const { User } = require('../models/User');
const { PharmacyProfile } = require('../models/PharmacyProfile');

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
      pendingApprovals,
      recentUsersRaw,
      pendingPharmaciesRaw,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'PATIENT' }),
      User.countDocuments({ role: 'PHARMACY' }),
      User.countDocuments({ role: 'PHARMACY', accountStatus: 'PENDING_APPROVAL' }),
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
          pendingApprovals,
        },
        recentUsers,
        pendingPharmacies,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { approvePharmacy, suspendPharmacy, listPharmacies, getAdminDashboard };
