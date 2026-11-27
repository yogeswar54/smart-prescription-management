"""
Deterministic Medical Prescription Parser.
Extracts structured prescription and medication details from OCR text using
high-precision clinical pattern matching and Indian prescription conventions.
Zero hallucination: missing fields remain NOT_FOUND; ambiguous items are marked UNCLEAR.
"""
import re
from typing import List, Tuple, Optional
from app.schemas.extraction import (
    PrescriptionDetails,
    MedicineExtraction,
    ExtractedField,
    FieldStatus,
)


class PrescriptionParser:
    """Rule-based clinical extraction engine."""

    # Medical abbreviation maps
    FREQUENCY_MAP = {
        "od": "Once daily",
        "o.d.": "Once daily",
        "once daily": "Once daily",
        "1 daily": "Once daily",
        "bd": "Twice daily",
        "b.d.": "Twice daily",
        "bid": "Twice daily",
        "b.i.d.": "Twice daily",
        "twice daily": "Twice daily",
        "tds": "Three times daily",
        "t.d.s.": "Three times daily",
        "tid": "Three times daily",
        "t.i.d.": "Three times daily",
        "thrice daily": "Three times daily",
        "qid": "Four times daily",
        "q.i.d.": "Four times daily",
        "qds": "Four times daily",
        "sos": "As needed (when required)",
        "s.o.s.": "As needed (when required)",
        "prn": "As needed (when required)",
        "hs": "At bedtime",
        "h.s.": "At bedtime",
    }

    TIMING_MAP = {
        "ac": "Before food (empty stomach)",
        "a.c.": "Before food (empty stomach)",
        "before meals": "Before food",
        "before food": "Before food",
        "pc": "After food",
        "p.c.": "After food",
        "after meals": "After food",
        "after food": "After food",
        "with food": "With food",
        "with meals": "With meals",
        "empty stomach": "Empty stomach",
        "at bedtime": "At bedtime",
    }

    ROUTE_MAP = {
        "oral": "Oral",
        "po": "Oral",
        "p.o.": "Oral",
        "topical": "Topical",
        "external": "External use only",
        "iv": "Intravenous (IV)",
        "i.v.": "Intravenous (IV)",
        "im": "Intramuscular (IM)",
        "i.m.": "Intramuscular (IM)",
        "sublingual": "Sublingual",
        "inhalation": "Inhalation",
        "nasal": "Nasal",
        "ophthalmic": "Ophthalmic (Eye)",
        "otic": "Otic (Ear)",
    }

    STRENGTH_REGEX = re.compile(
        r"\b(\d+(?:\.\d+)?\s*(?:mg|g|mcg|ml|iu|%|gm|ug))\b", re.IGNORECASE
    )
    DOSAGE_REGEX = re.compile(
        r"\b((?:\d+(?:\.\d+)?|\bone|\btwo|\bthree|\bhalf)\s*(?:tablet|tablets|tab|capsule|capsules|cap|ml|tsp|tbsp|drop|drops|puff|puffs|sachet))\b",
        re.IGNORECASE,
    )
    DURATION_REGEX = re.compile(
        r"\b(?:for\s+)?(\d+\s*(?:day|days|d|week|weeks|wk|wks|month|months|mo))\b",
        re.IGNORECASE,
    )

    @classmethod
    def parse(cls, ocr_text: str) -> Tuple[PrescriptionDetails, List[MedicineExtraction]]:
        """Parses raw OCR prescription text into structured entities."""
        lines = [l.strip() for l in ocr_text.splitlines() if l.strip()]

        details = cls._extract_details(lines)
        medicines = cls._extract_medicines(lines)

        return details, medicines

    @classmethod
    def _extract_details(cls, lines: List[str]) -> PrescriptionDetails:
        """Extracts doctor, clinic, date, patient, and instructions."""
        doctor_val = None
        doctor_source = None
        clinic_val = None
        clinic_source = None
        date_val = None
        date_source = None
        patient_val = None
        patient_source = None
        instructions_list = []

        date_pattern = re.compile(
            r"\b(?:Date[:\s]*)?(\d{1,2}[-/\.]\d{1,2}[-/\.]\d{2,4}|\d{4}[-/\.]\d{1,2}[-/\.]\d{1,2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4})\b",
            re.IGNORECASE,
        )

        for line in lines:
            lower = line.lower()

            # Doctor name
            if not doctor_val and (lower.startswith("dr.") or "dr " in lower or "doctor" in lower or "mbbs" in lower or "m.d." in lower):
                doctor_val = line
                doctor_source = line

            # Clinic or hospital
            if not clinic_val and ("hospital" in lower or "clinic" in lower or "centre" in lower or "center" in lower or "health" in lower or "nursing home" in lower):
                # Ensure it's not the doctor line
                if line != doctor_val:
                    clinic_val = line
                    clinic_source = line

            # Date
            if not date_val:
                m_date = date_pattern.search(line)
                if m_date:
                    date_val = m_date.group(1)
                    date_source = line

            # Patient name
            if not patient_val and ("patient" in lower or "name:" in lower or "pt:" in lower):
                patient_val = re.sub(r"^(?:patient(?:\s+name)?|name|pt)[\s:]*", "", line, flags=re.IGNORECASE).strip()
                # If there's an age or gender delimiter, take the first part
                if "|" in patient_val:
                    patient_val = patient_val.split("|")[0].strip()
                patient_source = line

            # Instructions or advice
            if "advice" in lower or "instruction" in lower or "review" in lower or "diet" in lower or "drink" in lower:
                instructions_list.append(line)

        return PrescriptionDetails(
            doctorName=ExtractedField(
                value=doctor_val,
                status=FieldStatus.EXTRACTED if doctor_val else FieldStatus.NOT_FOUND,
                confidence=0.92 if doctor_val else None,
                sourceText=doctor_source,
            ),
            clinicOrHospital=ExtractedField(
                value=clinic_val,
                status=FieldStatus.EXTRACTED if clinic_val else FieldStatus.NOT_FOUND,
                confidence=0.90 if clinic_val else None,
                sourceText=clinic_source,
            ),
            prescriptionDate=ExtractedField(
                value=date_val,
                status=FieldStatus.EXTRACTED if date_val else FieldStatus.NOT_FOUND,
                confidence=0.95 if date_val else None,
                sourceText=date_source,
            ),
            patientName=ExtractedField(
                value=patient_val,
                status=FieldStatus.EXTRACTED if patient_val else FieldStatus.NOT_FOUND,
                confidence=0.88 if patient_val else None,
                sourceText=patient_source,
            ),
            generalInstructions=ExtractedField(
                value="; ".join(instructions_list) if instructions_list else None,
                status=FieldStatus.EXTRACTED if instructions_list else FieldStatus.NOT_FOUND,
                confidence=0.89 if instructions_list else None,
                sourceText="\n".join(instructions_list) if instructions_list else None,
            ),
            additionalNotes=ExtractedField(
                value=None,
                status=FieldStatus.NOT_FOUND,
                confidence=None,
                sourceText=None,
            ),
        )

    @classmethod
    def _extract_medicines(cls, lines: List[str]) -> List[MedicineExtraction]:
        """Identifies medicine lines and extracts structured medication fields."""
        medicines: List[MedicineExtraction] = []
        med_prefix_regex = re.compile(
            r"^(?:\d+[\.\)]|\*|•|-)?\s*(?:tab(?:let)?|cap(?:sule)?|syp|syrup|inj(?:ection)?|oint(?:ment)?|drops|gel|cream|susp(?:ension)?)\.?\s*",
            re.IGNORECASE,
        )

        in_rx_section = False

        for line in lines:
            lower = line.lower()
            if "rx" in lower or "medications" in lower or "prescribed" in lower:
                in_rx_section = True
                continue

            # Check if this line looks like a medicine line
            has_med_prefix = bool(med_prefix_regex.match(line))
            has_strength = bool(cls.STRENGTH_REGEX.search(line))
            starts_with_num = bool(re.match(r"^\d+[\.\)]\s*[A-Z]", line))

            if has_med_prefix or has_strength or (in_rx_section and starts_with_num):
                med = cls._parse_single_medicine(line)
                if med:
                    medicines.append(med)

        return medicines

    @classmethod
    def _parse_single_medicine(cls, line: str) -> Optional[MedicineExtraction]:
        """Parses a single line into a structured MedicineExtraction object."""
        clean_line = re.sub(r"^\d+[\.\)]\s*", "", line).strip()
        lower = clean_line.lower()

        # Check for unreadable/ambiguous indicators
        is_unclear = "[unclear" in lower or "???" in lower or "illegible" in lower

        # 1. Strength
        m_strength = cls.STRENGTH_REGEX.search(clean_line)
        strength_val = m_strength.group(1) if m_strength else None

        # 2. Dosage
        m_dosage = cls.DOSAGE_REGEX.search(clean_line)
        dosage_val = m_dosage.group(1) if m_dosage else None

        # 3. Frequency
        freq_val = None
        freq_source = None
        for abbr, full_freq in cls.FREQUENCY_MAP.items():
            pattern = rf"\b{re.escape(abbr)}\b"
            if re.search(pattern, lower):
                freq_val = full_freq
                freq_source = abbr.upper()
                break

        # 4. Duration
        m_dur = cls.DURATION_REGEX.search(clean_line)
        duration_val = m_dur.group(1) if m_dur else None

        # 5. Timing
        timing_val = None
        for abbr, full_timing in cls.TIMING_MAP.items():
            pattern = rf"\b{re.escape(abbr)}\b"
            if re.search(pattern, lower):
                timing_val = full_timing
                break

        # 6. Route
        route_val = None
        for abbr, full_route in cls.ROUTE_MAP.items():
            pattern = rf"\b{re.escape(abbr)}\b"
            if re.search(pattern, lower):
                route_val = full_route
                break

        # 7. Medicine Name extraction
        # Strip prefixes like Tab., Cap., Syp., and trailing dosages
        med_name_candidate = clean_line
        # Remove prefix
        med_name_candidate = re.sub(
            r"^(?:tab(?:let)?|cap(?:sule)?|syp|syrup|inj(?:ection)?|oint(?:ment)?|drops|gel|cream)\.?\s*",
            "",
            med_name_candidate,
            flags=re.IGNORECASE,
        )
        # Take portion up to strength, hyphen, or dosage
        if strength_val and strength_val in med_name_candidate:
            parts = med_name_candidate.split(strength_val)
            med_name_candidate = parts[0].strip()
        elif "-" in med_name_candidate:
            med_name_candidate = med_name_candidate.split("-")[0].strip()

        med_name_candidate = med_name_candidate.strip(" -:,")

        if not med_name_candidate:
            med_name_candidate = "Unidentified Medicine"
            is_unclear = True

        name_status = FieldStatus.UNCLEAR if is_unclear else FieldStatus.EXTRACTED
        name_conf = 0.50 if is_unclear else 0.92

        return MedicineExtraction(
            medicineName=ExtractedField(
                value=med_name_candidate,
                status=name_status,
                confidence=name_conf,
                sourceText=clean_line,
                reason="Handwriting or dosage pattern ambiguous" if is_unclear else None,
            ),
            brandName=ExtractedField(
                value=med_name_candidate if not med_name_candidate.startswith("Generic") else None,
                status=name_status,
                confidence=name_conf,
                sourceText=clean_line,
            ),
            genericName=ExtractedField(
                value=None,
                status=FieldStatus.NOT_FOUND,
                confidence=None,
                sourceText=None,
            ),
            strength=ExtractedField(
                value=strength_val,
                status=FieldStatus.EXTRACTED if strength_val else FieldStatus.NOT_FOUND,
                confidence=0.94 if strength_val else None,
                sourceText=strength_val,
            ),
            dosage=ExtractedField(
                value=dosage_val,
                status=FieldStatus.EXTRACTED if dosage_val else FieldStatus.NOT_FOUND,
                confidence=0.90 if dosage_val else None,
                sourceText=dosage_val,
            ),
            frequency=ExtractedField(
                value=freq_val,
                status=FieldStatus.EXTRACTED if freq_val else FieldStatus.NOT_FOUND,
                confidence=0.92 if freq_val else None,
                sourceText=freq_source,
            ),
            duration=ExtractedField(
                value=duration_val,
                status=FieldStatus.EXTRACTED if duration_val else FieldStatus.NOT_FOUND,
                confidence=0.91 if duration_val else None,
                sourceText=duration_val,
            ),
            route=ExtractedField(
                value=route_val,
                status=FieldStatus.EXTRACTED if route_val else FieldStatus.NOT_FOUND,
                confidence=0.88 if route_val else None,
                sourceText=route_val,
            ),
            timing=ExtractedField(
                value=timing_val,
                status=FieldStatus.EXTRACTED if timing_val else FieldStatus.NOT_FOUND,
                confidence=0.89 if timing_val else None,
                sourceText=timing_val,
            ),
            instructions=ExtractedField(
                value=clean_line,
                status=FieldStatus.EXTRACTED,
                confidence=0.90,
                sourceText=clean_line,
            ),
            rawText=line,
            needsReview=is_unclear or not strength_val or not dosage_val,
            reviewReason=(
                "Missing strength or dosage specification; physician verification advised."
                if (not strength_val or not dosage_val)
                else None
            ),
        )
