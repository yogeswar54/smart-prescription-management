const { PharmacyProfile } = require('../models/PharmacyProfile');
const { User } = require('../models/User');

/**
 * GET /api/v1/pharmacy/dashboard
 * Read-only operational metrics and recent requests for approved pharmacies.
 * Privacy: Pharmacies see only orders and requests relevant to their account.
 */
async function getPharmacyDashboard(req, res, next) {
  try {
    const user = await User.findById(req.user.sub).lean();
    const profile = await PharmacyProfile.findOne({ user: req.user.sub }).lean();

    return res.status(200).json({
      success: true,
      message: 'Pharmacy dashboard data retrieved',
      data: {
        pharmacyName: profile?.pharmacyName || user?.name || 'Authorized Pharmacy',
        accountStatus: user?.accountStatus || 'ACTIVE',
        stats: {
          newRequests: 0,      // Placeholder until Phase 5
          activeOrders: 0,     // Placeholder until Phase 5
          ordersPreparing: 0,  // Placeholder until Phase 5
          deliveredOrders: 0,  // Placeholder until Phase 5
        },
        recentRequests: [],    // Empty state: no new prescription requests
        recentOrders: [],      // Empty state: no orders available
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getPharmacyDashboard };
