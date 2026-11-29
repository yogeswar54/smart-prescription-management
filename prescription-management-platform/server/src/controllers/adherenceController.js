const mongoose = require('mongoose');
const { z } = require('zod');
const { MedicationAdherence, ADHERENCE_STATUSES } = require('../models/MedicationAdherence');
const {
  markReminderTaken,
  markReminderSkipped,
  calculateAdherenceSummary,
} = require('../services/adherenceService');

/**
 * Phase 8 — Medication Adherence Controller
 *
 * Enforces strict patient ownership and preserves historical adherence records.
 */

const markSkippedSchema = z.object({
  skippedReason: z
    .string()
    .trim()
    .max(300, 'Skipped reason cannot exceed 300 characters')
    .optional()
    .default(''),
});

/**
 * Build MongoDB filter for adherence queries.
 */
function buildAdherenceFilter(patientId, query) {
  const filter = { patient: patientId };
  const { status, medicineName, startDate, endDate } = query;

  if (status && ADHERENCE_STATUSES.includes(status)) {
    filter.status = status;
  }
  if (medicineName && typeof medicineName === 'string' && medicineName.trim()) {
    filter.medicineName = { $regex: medicineName.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  }
  if (startDate || endDate) {
    filter.scheduledAt = {};
    if (startDate) {
      const s = new Date(startDate);
      if (!isNaN(s.getTime())) filter.scheduledAt.$gte = s;
    }
    if (endDate) {
      const e = new Date(endDate);
      if (!isNaN(e.getTime())) {
        e.setHours(23, 59, 59, 999);
        filter.scheduledAt.$lte = e;
      }
    }
    if (Object.keys(filter.scheduledAt).length === 0) {
      delete filter.scheduledAt;
    }
  }

  return filter;
}

/**
 * GET /api/v1/patient/medication-adherence
 */
async function getAdherenceList(req, res, next) {
  try {
    const patientId = req.user.sub;
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '20', 10)));

    const filter = buildAdherenceFilter(patientId, req.query);

    const [records, total] = await Promise.all([
      MedicationAdherence.find(filter)
        .sort({ scheduledAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      MedicationAdherence.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        records,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/patient/medication-adherence/summary
 */
async function getAdherenceSummary(req, res, next) {
  try {
    const patientId = req.user.sub;
    const filter = buildAdherenceFilter(patientId, req.query);

    const records = await MedicationAdherence.find(filter)
      .select('status scheduledAt')
      .lean();

    const summary = calculateAdherenceSummary(records);

    return res.status(200).json({
      success: true,
      data: { summary },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/patient/medication-adherence/history
 */
async function getAdherenceHistory(req, res, next) {
  try {
    const patientId = req.user.sub;
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '30', 10)));

    const filter = buildAdherenceFilter(patientId, req.query);

    const [history, total, distinctMedicines] = await Promise.all([
      MedicationAdherence.find(filter)
        .sort({ scheduledAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      MedicationAdherence.countDocuments(filter),
      MedicationAdherence.distinct('medicineName', { patient: patientId }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        history,
        medicines: distinctMedicines.sort(),
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/patient/medication-adherence/:id
 */
async function getAdherenceById(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid adherence identifier format.',
      });
    }

    const record = await MedicationAdherence.findById(id).lean();
    if (!record) {
      return res.status(404).json({
        success: false,
        message: 'Medication adherence record not found.',
      });
    }

    if (record.patient.toString() !== patientId) {
      return res.status(403).json({
        success: false,
        message: 'Access forbidden: record does not belong to you.',
      });
    }

    return res.status(200).json({
      success: true,
      data: { record },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/patient/medication-reminders/:reminderId/mark-taken
 */
async function markTaken(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { reminderId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(reminderId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid reminder identifier format.',
      });
    }

    const adherence = await markReminderTaken(reminderId, patientId);

    return res.status(200).json({
      success: true,
      message: 'Medication marked as taken.',
      data: { adherence },
    });
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({
        success: false,
        message: err.message,
      });
    }
    next(err);
  }
}

/**
 * POST /api/v1/patient/medication-reminders/:reminderId/mark-skipped
 */
async function markSkipped(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { reminderId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(reminderId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid reminder identifier format.',
      });
    }

    const parsed = markSkippedSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid skipped payload.',
      });
    }

    const adherence = await markReminderSkipped(
      reminderId,
      patientId,
      parsed.data.skippedReason
    );

    return res.status(200).json({
      success: true,
      message: 'Medication marked as skipped.',
      data: { adherence },
    });
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({
        success: false,
        message: err.message,
      });
    }
    next(err);
  }
}

module.exports = {
  getAdherenceList,
  getAdherenceSummary,
  getAdherenceHistory,
  getAdherenceById,
  markTaken,
  markSkipped,
};
