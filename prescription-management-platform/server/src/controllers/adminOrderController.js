const { PharmacyOrder, ORDER_STATUSES } = require('../models/PharmacyOrder');
const { PharmacyProfile } = require('../models/PharmacyProfile');

/**
 * GET /api/v1/admin/orders
 * Operational order monitoring for administrators.
 * Healthcare Privacy: Does not expose prescription file contents or clinical notes.
 */
async function listAllOrders(req, res, next) {
  try {
    const { status, pharmacyId, patientId, search } = req.query;
    const filter = {};

    if (status && ORDER_STATUSES.includes(status)) {
      filter.status = status;
    }
    if (pharmacyId) {
      filter.pharmacy = pharmacyId;
    }
    if (patientId) {
      filter.patient = patientId;
    }

    const orders = await PharmacyOrder.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('patient', 'name email')
      .populate('pharmacy', 'name email')
      .select('-items -notes -clarificationMessage')
      .lean();

    const pharmacyIds = [...new Set(orders.map((o) => o.pharmacy?._id?.toString()).filter(Boolean))];
    const profiles = await PharmacyProfile.find({ user: { $in: pharmacyIds } })
      .select('user pharmacyName city')
      .lean();
    const profileMap = {};
    profiles.forEach((p) => {
      profileMap[p.user.toString()] = p;
    });

    let result = orders.map((o) => ({
      ...o,
      pharmacyName: profileMap[o.pharmacy?._id?.toString()]?.pharmacyName || o.pharmacy?.name || 'Pharmacy',
    }));

    if (search && typeof search === 'string' && search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter(
        (o) =>
          o._id.toString().toLowerCase().includes(q) ||
          (o.patient?.name || '').toLowerCase().includes(q) ||
          (o.pharmacyName || '').toLowerCase().includes(q)
      );
    }

    return res.status(200).json({
      success: true,
      message: 'Admin orders retrieved',
      data: { orders: result },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/admin/orders/:id
 * Operational order detail monitoring (status history, delivery info, quotation totals).
 * Does not expose raw prescription document or clinical contents.
 */
async function getOrderById(req, res, next) {
  try {
    const order = await PharmacyOrder.findById(req.params.id)
      .populate('patient', 'name email phone')
      .populate('pharmacy', 'name email phone')
      .populate('statusHistory.updatedBy', 'name role')
      .lean();

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const pharmacyProfile = await PharmacyProfile.findOne({ user: order.pharmacy?._id })
      .select('pharmacyName city pinCode address')
      .lean();

    return res.status(200).json({
      success: true,
      message: 'Order operational details retrieved',
      data: {
        order: {
          ...order,
          pharmacyProfile: pharmacyProfile || null,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listAllOrders,
  getOrderById,
};
