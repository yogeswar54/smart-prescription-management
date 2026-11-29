const Prescription = require('../models/Prescription');
const { MedicationSchedule } = require('../models/MedicationSchedule');
const { MedicationReminder } = require('../models/MedicationReminder');
const { MedicationAdherence } = require('../models/MedicationAdherence');
const { getLocalDayBoundsUtc } = require('../utils/timezone');

/**
 * GET /api/v1/patient/dashboard
 * Summary stats, recent prescriptions, and today's schedule for the logged-in patient.
 * Privacy & Security: Strictly queries only the authenticated patient's records.
 */
async function getPatientDashboard(req, res, next) {
  try {
    const patientId = req.user.sub;
    const { startUtc, endUtc } = getLocalDayBoundsUtc(new Date(), 'Asia/Kolkata');

    const [prescriptions, activeSchedulesCount, todayRemindersList] = await Promise.all([
      Prescription.find({ patient: patientId }).sort({ createdAt: -1 }).lean(),
      MedicationSchedule.countDocuments({ patient: patientId, status: 'ACTIVE' }),
      MedicationReminder.find({
        patient: patientId,
        scheduledAt: { $gte: startUtc, $lt: endUtc },
      })
        .sort({ scheduledAt: 1 })
        .lean(),
    ]);

    const reminderIds = todayRemindersList.map((r) => r._id);
    const adherenceList = await MedicationAdherence.find({
      reminder: { $in: reminderIds },
    }).lean();
    const adherenceMap = new Map(adherenceList.map((a) => [a.reminder.toString(), a]));

    const completedReminders = adherenceList.filter((a) => a.status === 'TAKEN').length;

    const recentPrescriptions = prescriptions.slice(0, 5).map((p) => ({
      id: p._id,
      title: p.title,
      doctorName: p.doctorName,
      clinicOrHospital: p.clinicOrHospital,
      datePrescribed: p.prescriptionDate || p.createdAt,
      medicationCount: p.medicineCount || p.extractedMedicines?.length || 0,
      status: p.verificationStatus || p.processingStatus,
    }));

    const todaySchedule = todayRemindersList.slice(0, 6).map((r) => {
      const adh = adherenceMap.get(r._id.toString());
      return {
        id: r._id,
        medicineName: r.medicineName,
        strength: r.strength,
        dosage: r.prescribedDosage,
        scheduledAt: r.scheduledAt,
        adherenceStatus: adh?.status || 'PENDING',
      };
    });

    return res.status(200).json({
      success: true,
      message: 'Patient dashboard data retrieved',
      data: {
        stats: {
          totalPrescriptions: prescriptions.length,
          activeMedications: activeSchedulesCount,
          todayReminders: todayRemindersList.length,
          completedReminders,
        },
        recentPrescriptions,
        todaySchedule,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getPatientDashboard };
