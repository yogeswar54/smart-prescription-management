const { User } = require('../models/User');
const { PharmacyProfile } = require('../models/PharmacyProfile');

/**
 * GET /api/v1/patient/pharmacies
 * Discover admin-approved (ACTIVE) pharmacies.
 * Supports filtering by search (name/city), pinCode, and deliveryAvailable.
 */
async function listApprovedPharmacies(req, res, next) {
  try {
    const { search, pinCode, deliveryAvailable } = req.query;

    const activePharmacyUsers = await User.find({
      role: 'PHARMACY',
      accountStatus: 'ACTIVE',
    })
      .select('_id name email phone')
      .lean();

    if (activePharmacyUsers.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'Approved pharmacies retrieved',
        data: { pharmacies: [] },
      });
    }

    const userIds = activePharmacyUsers.map((u) => u._id);
    const userMap = {};
    activePharmacyUsers.forEach((u) => {
      userMap[u._id.toString()] = u;
    });

    const profileFilter = { user: { $in: userIds } };

    if (deliveryAvailable === 'true') {
      profileFilter.deliveryAvailable = true;
    }

    if (pinCode && typeof pinCode === 'string' && pinCode.trim()) {
      const safePin = pinCode.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      profileFilter.$or = [
        { pinCode: new RegExp(safePin, 'i') },
        { serviceableAreas: new RegExp(safePin, 'i') },
      ];
    }

    if (search && typeof search === 'string' && search.trim()) {
      const safeSearch = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const searchConditions = [
        { pharmacyName: safeSearch },
        { city: safeSearch },
        { address: safeSearch },
        { serviceableAreas: safeSearch },
      ];
      if (profileFilter.$or) {
        profileFilter.$and = [{ $or: profileFilter.$or }, { $or: searchConditions }];
        delete profileFilter.$or;
      } else {
        profileFilter.$or = searchConditions;
      }
    }

    const profiles = await PharmacyProfile.find(profileFilter).sort({ pharmacyName: 1 }).lean();

    const pharmacies = profiles.map((p) => {
      const u = userMap[p.user.toString()] || {};
      return {
        id: p.user,
        profileId: p._id,
        pharmacyName: p.pharmacyName,
        contactPersonName: p.contactPersonName,
        email: u.email || '',
        phone: p.phone || u.phone || '',
        address: p.address,
        city: p.city || '',
        pinCode: p.pinCode || '',
        operatingHours: p.operatingHours || '',
        deliveryAvailable: Boolean(p.deliveryAvailable),
        serviceableAreas: p.serviceableAreas || [],
        isVerified: true,
      };
    });

    return res.status(200).json({
      success: true,
      message: 'Approved pharmacies retrieved',
      data: { pharmacies },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/patient/pharmacies/:id
 * Public operational details of a single approved pharmacy.
 */
async function getPharmacyById(req, res, next) {
  try {
    const user = await User.findOne({
      _id: req.params.id,
      role: 'PHARMACY',
      accountStatus: 'ACTIVE',
    })
      .select('_id name email phone accountStatus')
      .lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Approved pharmacy not found',
      });
    }

    const profile = await PharmacyProfile.findOne({ user: user._id }).lean();
    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Pharmacy profile not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Pharmacy details retrieved',
      data: {
        pharmacy: {
          id: user._id,
          pharmacyName: profile.pharmacyName,
          contactPersonName: profile.contactPersonName,
          email: user.email,
          phone: profile.phone || user.phone || '',
          address: profile.address,
          city: profile.city || '',
          pinCode: profile.pinCode || '',
          operatingHours: profile.operatingHours || '',
          deliveryAvailable: Boolean(profile.deliveryAvailable),
          serviceableAreas: profile.serviceableAreas || [],
          licenseNumber: profile.licenseNumber || '',
          isVerified: true,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listApprovedPharmacies,
  getPharmacyById,
};
