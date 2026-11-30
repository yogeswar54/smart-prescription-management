const { User } = require('../models/User');
const { PharmacyProfile } = require('../models/PharmacyProfile');
const { DoctorProfile } = require('../models/DoctorProfile');
const { getFileStream } = require('../services/storageService');

/**
 * PATCH /api/v1/admin/pharmacies/:id/approve
 * Approve a pending pharmacy account.
 * Only ADMIN role can call this.
 */
async function approvePharmacy(req, res, next) {
  try {
    const user = await User.findById(req.params.id);

    if (!user || user.role !== 'PHARMACY') {
      return res.status(404).json({
        success: false,
        message: 'Pharmacy account not found',
        errors: [],
      });
    }

    if (user.accountStatus === 'ACTIVE') {
      return res.status(400).json({
        success: false,
        message: 'This pharmacy is already approved and active',
        errors: [],
      });
    }

    user.accountStatus = 'ACTIVE';
    await user.save();

    // Record who approved and when
    await PharmacyProfile.findOneAndUpdate(
      { user: user._id },
      { approvedBy: req.user.sub, approvedAt: new Date() }
    );

    return res.status(200).json({
      success: true,
      message: `Pharmacy account for "${user.name}" has been approved.`,
      data: { user: user.toSafeObject() },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/admin/pharmacies/:id/suspend
 * Suspend an active pharmacy account.
 * Only ADMIN role can call this.
 */
async function suspendPharmacy(req, res, next) {
  try {
    const user = await User.findById(req.params.id);

    if (!user || user.role !== 'PHARMACY') {
      return res.status(404).json({
        success: false,
        message: 'Pharmacy account not found',
        errors: [],
      });
    }

    if (user.accountStatus === 'SUSPENDED') {
      return res.status(400).json({
        success: false,
        message: 'This pharmacy is already suspended',
        errors: [],
      });
    }

    user.accountStatus = 'SUSPENDED';
    await user.save();

    return res.status(200).json({
      success: true,
      message: `Pharmacy account for "${user.name}" has been suspended.`,
      data: { user: user.toSafeObject() },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/admin/pharmacies
 * List all pharmacy accounts with their profiles.
 * Only ADMIN role can call this.
 */
async function listPharmacies(req, res, next) {
  try {
    const pharmacies = await User.find({ role: 'PHARMACY' }).lean();

    const profiles = await PharmacyProfile.find({
      user: { $in: pharmacies.map((p) => p._id) },
    }).lean();

    const profileMap = {};
    profiles.forEach((p) => {
      profileMap[p.user.toString()] = p;
    });

    const result = pharmacies.map((p) => ({
      id: p._id,
      name: p.name,
      email: p.email,
      phone: p.phone,
      accountStatus: p.accountStatus,
      createdAt: p.createdAt,
      profile: profileMap[p._id.toString()] || null,
    }));

    return res.status(200).json({
      success: true,
      message: 'Pharmacy list retrieved',
      data: { pharmacies: result },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/admin/dashboard
 * Aggregated platform metrics and pending approvals for system administrators.
 * Healthcare Privacy: Minimum-necessary principle strictly observed.
 * Does NOT expose patient medical details, prescriptions, or treatment records.
 */
async function getAdminDashboard(req, res, next) {
  try {
    const [
      totalUsers,
      registeredPatients,
      registeredPharmacies,
      registeredDoctors,
      pendingApprovals,
      pendingDoctorApprovals,
      recentUsersRaw,
      pendingPharmaciesRaw,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'PATIENT' }),
      User.countDocuments({ role: 'PHARMACY' }),
      User.countDocuments({ role: 'DOCTOR' }),
      User.countDocuments({ role: { $in: ['PHARMACY', 'DOCTOR'] }, accountStatus: 'PENDING_APPROVAL' }),
      User.countDocuments({ role: 'DOCTOR', accountStatus: 'PENDING_APPROVAL' }),
      User.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .select('name email role accountStatus createdAt')
        .lean(),
      User.find({ role: 'PHARMACY', accountStatus: 'PENDING_APPROVAL' })
        .sort({ createdAt: -1 })
        .select('name email phone accountStatus createdAt')
        .lean(),
    ]);

    // Attach pharmacy profile info if available
    const pendingProfiles = await PharmacyProfile.find({
      user: { $in: pendingPharmaciesRaw.map((p) => p._id) },
    }).lean();

    const profileMap = {};
    pendingProfiles.forEach((prof) => {
      profileMap[prof.user.toString()] = prof;
    });

    const pendingPharmacies = pendingPharmaciesRaw.map((p) => ({
      id: p._id,
      name: p.name,
      email: p.email,
      phone: p.phone,
      accountStatus: p.accountStatus,
      createdAt: p.createdAt,
      pharmacyName: profileMap[p._id.toString()]?.pharmacyName || p.name,
      address: profileMap[p._id.toString()]?.address || 'Not specified',
    }));

    const recentUsers = recentUsersRaw.map((u) => ({
      id: u._id,
      name: u.name,
      email: u.email,
      role: u.role,
      accountStatus: u.accountStatus,
      createdAt: u.createdAt,
    }));

    return res.status(200).json({
      success: true,
      message: 'Admin dashboard overview retrieved',
      data: {
        stats: {
          totalUsers,
          registeredPatients,
          registeredPharmacies,
          registeredDoctors,
          pendingApprovals,
          pendingDoctorApprovals,
        },
        recentUsers,
        pendingPharmacies,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/admin/doctors
 * List all doctor accounts with their professional profiles (no patient medical records exposed).
 */
async function listDoctors(req, res, next) {
  try {
    const { status } = req.query;
    const doctors = await User.find({ role: 'DOCTOR' }).sort({ createdAt: -1 }).lean();
    const profiles = await DoctorProfile.find({
      user: { $in: doctors.map((d) => d._id) },
    }).lean();

    const profileMap = new Map(profiles.map((p) => [p.user.toString(), p]));
    let result = doctors.map((d) => {
      const profile = profileMap.get(d._id.toString()) || null;
      return {
        id: d._id,
        name: d.name,
        email: d.email,
        phone: d.phone,
        accountStatus: d.accountStatus,
        createdAt: d.createdAt,
        profile,
      };
    });

    if (status) {
      result = result.filter((r) => r.profile?.approvalStatus === status || r.accountStatus === status);
    }

    return res.status(200).json({
      success: true,
      data: { doctors: result },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/admin/doctors/:id
 */
async function getDoctorById(req, res, next) {
  try {
    const user = await User.findById(req.params.id).lean();
    if (!user || user.role !== 'DOCTOR') {
      return res.status(404).json({ success: false, message: 'Doctor account not found.' });
    }
    const profile = await DoctorProfile.findOne({ user: user._id }).lean();

    return res.status(200).json({
      success: true,
      data: {
        doctor: {
          id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          accountStatus: user.accountStatus,
          createdAt: user.createdAt,
          profile,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/admin/doctors/:id/documents/:docId
 * Securely stream a doctor's private verification document to an ADMIN.
 */
async function getDoctorDocument(req, res, next) {
  try {
    const profile = await DoctorProfile.findOne({ user: req.params.id }).lean();
    if (!profile) {
      return res.status(404).json({ success: false, message: 'Doctor profile not found.' });
    }

    const doc = (profile.verificationDocuments || []).find(
      (d) => d._id.toString() === req.params.docId
    );
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Verification document not found.' });
    }

    res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(doc.originalFileName)}"`);

    const stream = await getFileStream(doc.storageKey);
    stream.pipe(res);
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/admin/doctors/:id/approve
 */
async function approveDoctor(req, res, next) {
  try {
    const user = await User.findById(req.params.id);
    if (!user || user.role !== 'DOCTOR') {
      return res.status(404).json({ success: false, message: 'Doctor account not found.' });
    }

    user.accountStatus = 'ACTIVE';
    await user.save();

    const profile = await DoctorProfile.findOneAndUpdate(
      { user: user._id },
      {
        $set: {
          approvalStatus: 'APPROVED',
          rejectionReason: '',
          approvedBy: req.user.sub,
          approvedAt: new Date(),
        },
        $push: {
          auditLog: {
            action: 'APPROVED',
            performedBy: req.user.sub,
            reason: 'Administrator approved doctor credentials',
            timestamp: new Date(),
          },
        },
      },
      { new: true }
    );

    return res.status(200).json({
      success: true,
      message: `Doctor account for "${user.name}" has been approved.`,
      data: { user: user.toSafeObject(), profile },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/admin/doctors/:id/reject
 */
async function rejectDoctor(req, res, next) {
  try {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    if (!reason || reason.length < 3) {
      return res.status(400).json({
        success: false,
        message: 'A rejection reason (at least 3 characters) is required.',
      });
    }

    const user = await User.findById(req.params.id);
    if (!user || user.role !== 'DOCTOR') {
      return res.status(404).json({ success: false, message: 'Doctor account not found.' });
    }

    user.accountStatus = 'REJECTED';
    await user.save();

    const profile = await DoctorProfile.findOneAndUpdate(
      { user: user._id },
      {
        $set: {
          approvalStatus: 'REJECTED',
          rejectionReason: reason,
        },
        $push: {
          auditLog: {
            action: 'REJECTED',
            performedBy: req.user.sub,
            reason,
            timestamp: new Date(),
          },
        },
      },
      { new: true }
    );

    return res.status(200).json({
      success: true,
      message: `Doctor application for "${user.name}" has been rejected.`,
      data: { user: user.toSafeObject(), profile },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/admin/doctors/:id/suspend
 */
async function suspendDoctor(req, res, next) {
  try {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : 'Suspended by administrator';
    const user = await User.findById(req.params.id);
    if (!user || user.role !== 'DOCTOR') {
      return res.status(404).json({ success: false, message: 'Doctor account not found.' });
    }

    user.accountStatus = 'SUSPENDED';
    await user.save();

    const profile = await DoctorProfile.findOneAndUpdate(
      { user: user._id },
      {
        $set: { approvalStatus: 'SUSPENDED' },
        $push: {
          auditLog: {
            action: 'SUSPENDED',
            performedBy: req.user.sub,
            reason,
            timestamp: new Date(),
          },
        },
      },
      { new: true }
    );

    return res.status(200).json({
      success: true,
      message: `Doctor account for "${user.name}" has been suspended.`,
      data: { user: user.toSafeObject(), profile },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  approvePharmacy,
  suspendPharmacy,
  listPharmacies,
  getAdminDashboard,
  listDoctors,
  getDoctorById,
  getDoctorDocument,
  approveDoctor,
  rejectDoctor,
  suspendDoctor,
};
