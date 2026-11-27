const Prescription = require('../models/Prescription');

/**
 * GET /api/v1/prescriptions
 * Returns prescriptions.
 * Patients receive only their own prescriptions.
 * Pharmacies and Admins can view prescriptions across patients.
 */
async function getPrescriptions(req, res, next) {
  try {
    const filter = {};
    if (req.user.role === 'PATIENT') {
      filter.patient = req.user.sub;
    } else if (req.query.patientId) {
      filter.patient = req.query.patientId;
    }

    if (req.query.status) {
      filter.status = req.query.status.toUpperCase();
    }

    const prescriptions = await Prescription.find(filter)
      .populate('patient', 'name email phone preferredLanguage')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: prescriptions.length,
      data: { prescriptions },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/prescriptions/:id
 * Retrieves a single prescription with ownership validation.
 */
async function getPrescriptionById(req, res, next) {
  try {
    const prescription = await Prescription.findById(req.params.id).populate(
      'patient',
      'name email phone preferredLanguage'
    );

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: 'Prescription not found',
      });
    }

    // Role safety: patients can only access their own prescriptions
    if (
      req.user.role === 'PATIENT' &&
      prescription.patient._id.toString() !== req.user.sub
    ) {
      return res.status(403).json({
        success: false,
        message: 'Access forbidden: You do not own this prescription',
      });
    }

    return res.status(200).json({
      success: true,
      data: { prescription },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/prescriptions
 * Creates a prescription record.
 */
async function createPrescription(req, res, next) {
  try {
    const { doctorName, clinicOrHospital, datePrescribed, medications, notes } = req.body;

    if (!doctorName || !clinicOrHospital) {
      return res.status(400).json({
        success: false,
        message: 'Doctor name and clinic/hospital are required',
      });
    }

    if (!medications || !Array.isArray(medications) || medications.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one medication with dosage and frequency is required',
      });
    }

    const patientId = req.user.role === 'PATIENT' ? req.user.sub : (req.body.patientId || req.user.sub);

    const prescription = new Prescription({
      patient: patientId,
      doctorName,
      clinicOrHospital,
      datePrescribed: datePrescribed || Date.now(),
      medications,
      notes: notes || '',
      status: 'ACTIVE',
    });

    await prescription.save();

    return res.status(201).json({
      success: true,
      message: 'Prescription record saved successfully',
      data: { prescription },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/prescriptions/:id
 * Updates prescription status or instructions.
 */
async function updatePrescription(req, res, next) {
  try {
    const prescription = await Prescription.findById(req.params.id);

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: 'Prescription not found',
      });
    }

    if (
      req.user.role === 'PATIENT' &&
      prescription.patient.toString() !== req.user.sub
    ) {
      return res.status(403).json({
        success: false,
        message: 'Access forbidden: You do not own this prescription',
      });
    }

    if (req.body.status) {
      prescription.status = req.body.status.toUpperCase();
    }
    if (req.body.notes !== undefined) {
      prescription.notes = req.body.notes;
    }

    await prescription.save();

    return res.status(200).json({
      success: true,
      message: 'Prescription updated successfully',
      data: { prescription },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/v1/prescriptions/:id
 * Removes a prescription record.
 */
async function deletePrescription(req, res, next) {
  try {
    const prescription = await Prescription.findById(req.params.id);

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: 'Prescription not found',
      });
    }

    if (
      req.user.role === 'PATIENT' &&
      prescription.patient.toString() !== req.user.sub
    ) {
      return res.status(403).json({
        success: false,
        message: 'Access forbidden: You do not own this prescription',
      });
    }

    await Prescription.findByIdAndDelete(req.params.id);

    return res.status(200).json({
      success: true,
      message: 'Prescription deleted successfully',
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getPrescriptions,
  getPrescriptionById,
  createPrescription,
  updatePrescription,
  deletePrescription,
};
