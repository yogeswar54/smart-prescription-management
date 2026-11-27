const Prescription = require('../models/Prescription');

/**
 * GET /api/v1/patient/dashboard
 * Read-only summary stats and recent prescriptions for the logged-in patient.
 * Privacy & Security: Strictly queries only the authenticated patient's records.
 */
async function getPatientDashboard(req, res, next) {
  try {
    const patientId = req.user.sub;

    // Fetch real prescriptions belonging to this patient
    const prescriptions = await Prescription.find({ patient: patientId })
      .sort({ createdAt: -1 })
      .lean();

    const totalPrescriptions = prescriptions.length;
    const activePrescriptions = prescriptions.filter((p) => p.status === 'ACTIVE');

    // Count active medications across active prescriptions
    let activeMedications = 0;
    activePrescriptions.forEach((p) => {
      if (Array.isArray(p.medications)) {
        activeMedications += p.medications.length;
      }
    });

    const recentPrescriptions = prescriptions.slice(0, 5).map((p) => ({
      id: p._id,
      doctorName: p.doctorName,
      clinicOrHospital: p.clinicOrHospital,
      datePrescribed: p.datePrescribed,
      medicationCount: p.medications ? p.medications.length : 0,
      status: p.status,
    }));

    return res.status(200).json({
      success: true,
      message: 'Patient dashboard data retrieved',
      data: {
        stats: {
          totalPrescriptions,
          activeMedications,
          todayReminders: 0, // Placeholder until Phase 5/6 medication reminders
          completedReminders: 0,
        },
        recentPrescriptions,
        todaySchedule: [], // Placeholder until Phase 5/6 medication scheduling
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getPatientDashboard };
