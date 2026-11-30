const { PharmacyProfile } = require('../models/PharmacyProfile');
const { User } = require('../models/User');
const { PharmacyOrder } = require('../models/PharmacyOrder');
const { MedicineInventory } = require('../models/MedicineInventory');
const InAppNotification = require('../models/InAppNotification');
const { z } = require('zod');
const { formatZodErrors } = require('../utils/validation');

const updatePharmacyProfileSchema = z.object({
  contactPersonName: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(20).optional(),
  address: z.string().trim().min(5).max(300).optional(),
  city: z.string().trim().max(100).optional(),
  pinCode: z.string().trim().max(20).optional(),
  operatingHours: z.string().trim().max(150).optional(),
  deliveryAvailable: z.boolean().optional(),
  serviceableAreas: z.array(z.string().trim().max(100)).optional(),
});

/**
 * GET /api/v1/pharmacy/dashboard
 * Real operational metrics and recent requests/orders for approved pharmacies.
 * Privacy: Pharmacies see only orders and requests assigned to their account.
 */
async function getPharmacyDashboard(req, res, next) {
  try {
    const pharmacyId = req.user.sub;
    const [user, profile, orders, lowStockCount, totalInventory] = await Promise.all([
      User.findById(pharmacyId).lean(),
      PharmacyProfile.findOne({ user: pharmacyId }).lean(),
      PharmacyOrder.find({ pharmacy: pharmacyId })
        .sort({ createdAt: -1 })
        .populate('patient', 'name phone')
        .lean(),
      MedicineInventory.countDocuments({ pharmacy: pharmacyId, isActive: true, stockStatus: { $in: ['LOW_STOCK', 'OUT_OF_STOCK'] } }),
      MedicineInventory.countDocuments({ pharmacy: pharmacyId, isActive: true }),
    ]);

    const pendingStatuses = ['REQUEST_SUBMITTED', 'AWAITING_PHARMACY_CONFIRMATION', 'NEEDS_CLARIFICATION'];
    const activeStatuses = ['QUOTATION_SENT', 'AWAITING_PATIENT_CONFIRMATION', 'ACCEPTED', 'PREPARING', 'READY_FOR_DISPATCH', 'OUT_FOR_DELIVERY'];

    const stats = {
      totalRequests: orders.length,
      newRequests: orders.filter((o) => pendingStatuses.includes(o.status)).length,
      pendingRequests: orders.filter((o) => pendingStatuses.includes(o.status)).length,
      acceptedOrders: orders.filter((o) => o.status === 'ACCEPTED').length,
      activeOrders: orders.filter((o) => activeStatuses.includes(o.status)).length,
      ordersPreparing: orders.filter((o) => ['PREPARING', 'READY_FOR_DISPATCH'].includes(o.status)).length,
      outForDelivery: orders.filter((o) => o.status === 'OUT_FOR_DELIVERY').length,
      deliveredOrders: orders.filter((o) => o.status === 'DELIVERED').length,
      rejectedOrCancelled: orders.filter((o) => ['REJECTED', 'CANCELLED'].includes(o.status)).length,
      totalInventory,
      lowStockCount,
    };

    const recentRequests = orders
      .filter((o) => pendingStatuses.includes(o.status))
      .slice(0, 5);

    const recentOrders = orders.slice(0, 5);

    return res.status(200).json({
      success: true,
      message: 'Pharmacy dashboard data retrieved',
      data: {
        pharmacyName: profile?.pharmacyName || user?.name || 'Authorized Pharmacy',
        accountStatus: user?.accountStatus || 'ACTIVE',
        stats,
        recentRequests,
        recentOrders,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/pharmacy/profile
 */
async function getPharmacyProfile(req, res, next) {
  try {
    const [user, profile] = await Promise.all([
      User.findById(req.user.sub).select('-passwordHash').lean(),
      PharmacyProfile.findOne({ user: req.user.sub }).lean(),
    ]);

    if (!user) {
      return res.status(404).json({ success: false, message: 'Pharmacy account not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'Pharmacy profile retrieved',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          accountStatus: user.accountStatus,
        },
        profile: profile || null,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/pharmacy/profile
 * Allows approved pharmacy to update permitted operational details.
 * Sensitive fields (licenseNumber, approvedBy, approvedAt, accountStatus) remain under admin control.
 */
async function updatePharmacyProfile(req, res, next) {
  try {
    const parsed = updatePharmacyProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: formatZodErrors(parsed.error),
      });
    }

    const updates = {};
    const allowedFields = [
      'contactPersonName',
      'phone',
      'address',
      'city',
      'pinCode',
      'operatingHours',
      'deliveryAvailable',
      'serviceableAreas',
    ];

    for (const field of allowedFields) {
      if (parsed.data[field] !== undefined) {
        updates[field] = parsed.data[field];
      }
    }

    if (parsed.data.phone !== undefined) {
      await User.findByIdAndUpdate(req.user.sub, { phone: parsed.data.phone });
    }

    const profile = await PharmacyProfile.findOneAndUpdate(
      { user: req.user.sub },
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();

    if (!profile) {
      return res.status(404).json({ success: false, message: 'Pharmacy profile not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'Pharmacy profile updated successfully',
      data: { profile },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/pharmacy/notifications
 */
async function getPharmacyNotifications(req, res, next) {
  try {
    const notifications = await InAppNotification.find({ patient: req.user.sub })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const unreadCount = notifications.filter((n) => !n.isRead).length;

    return res.status(200).json({
      success: true,
      message: 'Notifications retrieved',
      data: { notifications, unreadCount },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/pharmacy/notifications/:id/read
 */
async function markPharmacyNotificationRead(req, res, next) {
  try {
    const notification = await InAppNotification.findOneAndUpdate(
      { _id: req.params.id, patient: req.user.sub },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    ).lean();

    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'Notification marked as read',
      data: { notification },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getPharmacyDashboard,
  getPharmacyProfile,
  updatePharmacyProfile,
  getPharmacyNotifications,
  markPharmacyNotificationRead,
};
