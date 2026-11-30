const mongoose = require('mongoose');
const { z } = require('zod');
const Prescription = require('../models/Prescription');
const { PrescriptionVerification } = require('../models/PrescriptionVerification');
const { User } = require('../models/User');
const { PharmacyProfile } = require('../models/PharmacyProfile');
const { PharmacyOrder } = require('../models/PharmacyOrder');
const { MedicineInventory } = require('../models/MedicineInventory');
const InAppNotification = require('../models/InAppNotification');
const { resolveStockStatus } = require('./pharmacyInventoryController');
const { formatZodErrors } = require('../utils/validation');

const createOrderSchema = z.object({
  pharmacyId: z.string({ required_error: 'Pharmacy ID is required' }).min(1),
  prescriptionId: z.string({ required_error: 'Prescription ID is required' }).min(1),
  deliveryAddress: z.object({
    fullAddress: z.string({ required_error: 'Delivery address is required' }).trim().min(5).max(300),
    city: z.string().trim().max(100).optional().default(''),
    pinCode: z.string().trim().max(20).optional().default(''),
    phone: z.string().trim().max(20).optional().default(''),
  }),
  requestedQuantities: z.record(z.string(), z.number().int().min(1)).optional().default({}),
  notes: z.string().trim().max(500).optional().default(''),
});

/**
 * Helper: Extract immutable medicine list from an eligible prescription.
 * Patients cannot alter doctor-prescribed medicine names, strengths, or dosages.
 */
async function extractPrescriptionItems(prescription, requestedQuantities = {}) {
  const items = [];

  if (prescription.sourceType === 'DOCTOR_ISSUED' && Array.isArray(prescription.medications) && prescription.medications.length > 0) {
    prescription.medications.forEach((med, idx) => {
      const name = (med.medicineName || '').trim();
      if (!name) return;
      const qty = requestedQuantities[String(idx)] || requestedQuantities[name] || 1;
      items.push({
        medicineName: name,
        strength: (med.dosage || '').trim(),
        dosageForm: '',
        requestedQuantity: qty,
      });
    });
    return items;
  }

  // For patient-uploaded verified prescriptions, prefer verified fields if available
  const verification = await PrescriptionVerification.findOne({ prescription: prescription._id }).lean();
  if (verification && Array.isArray(verification.medicineReviews) && verification.medicineReviews.length > 0) {
    verification.medicineReviews.forEach((mr, idx) => {
      const name = (mr.medicineName?.correctedValue || mr.medicineName?.originalValue || '').trim();
      if (!name) return;
      const strength = (mr.strength?.correctedValue || mr.strength?.originalValue || '').trim();
      const qty = requestedQuantities[String(idx)] || requestedQuantities[name] || 1;
      items.push({
        medicineName: name,
        strength,
        dosageForm: '',
        requestedQuantity: qty,
      });
    });
    if (items.length > 0) return items;
  }

  const rawList = Array.isArray(prescription.extractedMedicines) && prescription.extractedMedicines.length > 0
    ? prescription.extractedMedicines
    : prescription.medications || [];

  rawList.forEach((med, idx) => {
    const name = (med?.medicineName?.value || med?.medicineName || med?.name || '').trim();
    if (!name) return;
    const strength = (med?.strength?.value || med?.strength || med?.dosage || '').trim();
    const dosageForm = (med?.dosageForm?.value || med?.dosageForm || '').trim();
    const qty = requestedQuantities[String(idx)] || requestedQuantities[name] || 1;
    items.push({
      medicineName: name,
      strength,
      dosageForm,
      requestedQuantity: qty,
    });
  });

  return items;
}

async function sendOrderNotification({ recipientId, title, message, medicineName = '' }) {
  try {
    await InAppNotification.create({
      patient: recipientId,
      title,
      message,
      type: 'PHARMACY_ORDER',
      detailedInfo: {
        medicineName,
        strength: '',
        dosage: '',
        instructions: message,
        scheduledTime: '',
      },
    });
  } catch (err) {
    console.warn('Order notification failed:', err.message);
  }
}

/**
 * Reserve or release inventory for an order's items.
 * delta > 0 releases stock back; delta < 0 reserves/decrements stock.
 */
async function adjustInventoryForOrder(order, mode) {
  // mode: 'RESERVE' | 'RELEASE'
  const itemsWithRef = (order.items || []).filter((item) => item.inventoryRef);
  if (itemsWithRef.length === 0) return;

  for (const item of itemsWithRef) {
    const qty = item.confirmedQuantity ?? item.requestedQuantity ?? 0;
    if (qty <= 0) continue;

    const inv = await MedicineInventory.findOne({
      _id: item.inventoryRef,
      pharmacy: order.pharmacy,
      isActive: true,
    });

    if (!inv) {
      if (mode === 'RESERVE') {
        const err = new Error(`Inventory item for "${item.medicineName}" is no longer available`);
        err.statusCode = 400;
        throw err;
      }
      continue;
    }

    if (mode === 'RESERVE') {
      if (inv.expiryDate && new Date(inv.expiryDate) < new Date()) {
        const err = new Error(`Medicine "${item.medicineName}" has expired stock`);
        err.statusCode = 400;
        throw err;
      }
      if (inv.availableQuantity < qty) {
        const err = new Error(
          `Insufficient stock for "${item.medicineName}". Available: ${inv.availableQuantity}, Required: ${qty}`
        );
        err.statusCode = 400;
        throw err;
      }
      inv.availableQuantity -= qty;
    } else if (mode === 'RELEASE') {
      inv.availableQuantity += qty;
    }

    inv.stockStatus = resolveStockStatus(inv.availableQuantity, inv.expiryDate, null);
    await inv.save();
  }
}

/**
 * POST /api/v1/patient/orders
 */
async function createOrder(req, res, next) {
  try {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: formatZodErrors(parsed.error),
      });
    }

    const { pharmacyId, prescriptionId, deliveryAddress, requestedQuantities, notes } = parsed.data;
    const patientId = req.user.sub;

    if (!mongoose.Types.ObjectId.isValid(pharmacyId) || !mongoose.Types.ObjectId.isValid(prescriptionId)) {
      return res.status(400).json({ success: false, message: 'Invalid pharmacy or prescription ID' });
    }

    // 1. Verify prescription ownership and eligibility
    const prescription = await Prescription.findOne({ _id: prescriptionId, patient: patientId }).lean();
    if (!prescription) {
      return res.status(404).json({ success: false, message: 'Prescription not found' });
    }

    const isEligible =
      prescription.sourceType === 'DOCTOR_ISSUED' ||
      prescription.verificationStatus === 'VERIFIED_BY_PATIENT';

    if (!isEligible) {
      return res.status(400).json({
        success: false,
        message:
          'Only doctor-issued prescriptions or patient-verified prescriptions can be used to place a pharmacy order.',
      });
    }

    // 2. Verify pharmacy is approved & active
    const pharmacyUser = await User.findOne({
      _id: pharmacyId,
      role: 'PHARMACY',
      accountStatus: 'ACTIVE',
    }).lean();

    if (!pharmacyUser) {
      return res.status(404).json({
        success: false,
        message: 'Selected pharmacy is not available or not approved by admin',
      });
    }

    // 3. Prevent duplicate active order for same prescription + pharmacy
    const duplicate = await PharmacyOrder.findOne({
      patient: patientId,
      pharmacy: pharmacyId,
      prescription: prescriptionId,
      status: { $nin: ['REJECTED', 'CANCELLED', 'DELIVERED'] },
    }).lean();

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: 'An active order already exists for this prescription at the selected pharmacy.',
      });
    }

    // 4. Extract immutable medicines from prescription
    const items = await extractPrescriptionItems(prescription, requestedQuantities);
    if (items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No medicines found in the selected prescription.',
      });
    }

    // 5. Create order
    const order = await PharmacyOrder.create({
      patient: patientId,
      pharmacy: pharmacyId,
      prescription: prescriptionId,
      items,
      deliveryAddress,
      paymentMethod: 'COD',
      paymentStatus: 'PENDING',
      status: 'REQUEST_SUBMITTED',
      notes,
      statusHistory: [
        {
          previousStatus: null,
          newStatus: 'REQUEST_SUBMITTED',
          updatedBy: patientId,
          reason: 'Patient submitted prescription order request',
          timestamp: new Date(),
        },
      ],
    });

    // 6. Notify pharmacy
    await sendOrderNotification({
      recipientId: pharmacyId,
      title: 'New Prescription Order Request',
      message: `A patient submitted a new prescription order request (${items.length} medicine(s)).`,
    });

    return res.status(201).json({
      success: true,
      message: 'Prescription order request submitted successfully',
      data: { order },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/patient/orders
 */
async function getPatientOrders(req, res, next) {
  try {
    const { status } = req.query;
    const filter = { patient: req.user.sub };
    if (status) {
      filter.status = status;
    }

    const orders = await PharmacyOrder.find(filter)
      .sort({ createdAt: -1 })
      .populate('pharmacy', 'name email phone')
      .populate('prescription', 'title doctorName sourceType prescriptionDate')
      .lean();

    const pharmacyIds = [...new Set(orders.map((o) => o.pharmacy?._id?.toString()).filter(Boolean))];
    const profiles = await PharmacyProfile.find({ user: { $in: pharmacyIds } }).lean();
    const profileMap = {};
    profiles.forEach((p) => {
      profileMap[p.user.toString()] = p;
    });

    const enriched = orders.map((o) => {
      const pId = o.pharmacy?._id?.toString();
      return {
        ...o,
        pharmacyProfile: pId ? profileMap[pId] || null : null,
      };
    });

    return res.status(200).json({
      success: true,
      message: 'Patient orders retrieved',
      data: { orders: enriched },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/patient/orders/:id
 */
async function getPatientOrderById(req, res, next) {
  try {
    const order = await PharmacyOrder.findOne({
      _id: req.params.id,
      patient: req.user.sub,
    })
      .populate('pharmacy', 'name email phone')
      .populate('prescription', 'title doctorName clinicOrHospital sourceType prescriptionDate')
      .lean();

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const pharmacyProfile = await PharmacyProfile.findOne({ user: order.pharmacy?._id }).lean();

    return res.status(200).json({
      success: true,
      message: 'Order details retrieved',
      data: { order: { ...order, pharmacyProfile: pharmacyProfile || null } },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/patient/orders/:id/accept-quotation
 */
async function acceptQuotation(req, res, next) {
  try {
    const order = await PharmacyOrder.findOne({
      _id: req.params.id,
      patient: req.user.sub,
    });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (!['QUOTATION_SENT', 'AWAITING_PATIENT_CONFIRMATION'].includes(order.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot accept quotation when order status is ${order.status}`,
      });
    }

    // Reserve inventory on acceptance
    await adjustInventoryForOrder(order, 'RESERVE');

    const prevStatus = order.status;
    order.status = 'ACCEPTED';
    order.statusHistory.push({
      previousStatus: prevStatus,
      newStatus: 'ACCEPTED',
      updatedBy: req.user.sub,
      reason: 'Patient accepted quotation (Cash on Delivery)',
      timestamp: new Date(),
    });

    await order.save();

    await sendOrderNotification({
      recipientId: order.pharmacy,
      title: 'Quotation Accepted',
      message: `Patient accepted the quotation for order #${order._id.toString().slice(-6).toUpperCase()}.`,
    });

    return res.status(200).json({
      success: true,
      message: 'Quotation accepted and order confirmed',
      data: { order },
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ success: false, message: err.message });
    }
    next(err);
  }
}

/**
 * POST /api/v1/patient/orders/:id/reject-quotation
 */
async function rejectQuotation(req, res, next) {
  try {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : 'Patient declined quotation';
    const order = await PharmacyOrder.findOne({
      _id: req.params.id,
      patient: req.user.sub,
    });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (!['QUOTATION_SENT', 'AWAITING_PATIENT_CONFIRMATION'].includes(order.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot reject quotation when order status is ${order.status}`,
      });
    }

    const prevStatus = order.status;
    order.status = 'CANCELLED';
    order.cancellationReason = reason;
    order.statusHistory.push({
      previousStatus: prevStatus,
      newStatus: 'CANCELLED',
      updatedBy: req.user.sub,
      reason,
      timestamp: new Date(),
    });

    await order.save();

    await sendOrderNotification({
      recipientId: order.pharmacy,
      title: 'Quotation Declined',
      message: `Patient declined the quotation for order #${order._id.toString().slice(-6).toUpperCase()}.`,
    });

    return res.status(200).json({
      success: true,
      message: 'Quotation rejected and order cancelled',
      data: { order },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/patient/orders/:id/cancel
 */
async function cancelOrder(req, res, next) {
  try {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : 'Cancelled by patient';
    const order = await PharmacyOrder.findOne({
      _id: req.params.id,
      patient: req.user.sub,
    });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const nonCancellable = ['OUT_FOR_DELIVERY', 'DELIVERED', 'REJECTED', 'CANCELLED'];
    if (nonCancellable.includes(order.status)) {
      return res.status(400).json({
        success: false,
        message: `Order cannot be cancelled when status is ${order.status}`,
      });
    }

    const reservedStatuses = ['ACCEPTED', 'PREPARING', 'READY_FOR_DISPATCH'];
    if (reservedStatuses.includes(order.status)) {
      await adjustInventoryForOrder(order, 'RELEASE');
    }

    const prevStatus = order.status;
    order.status = 'CANCELLED';
    order.cancellationReason = reason;
    order.statusHistory.push({
      previousStatus: prevStatus,
      newStatus: 'CANCELLED',
      updatedBy: req.user.sub,
      reason,
      timestamp: new Date(),
    });

    await order.save();

    await sendOrderNotification({
      recipientId: order.pharmacy,
      title: 'Order Cancelled by Patient',
      message: `Order #${order._id.toString().slice(-6).toUpperCase()} was cancelled by the patient.`,
    });

    return res.status(200).json({
      success: true,
      message: 'Order cancelled successfully',
      data: { order },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createOrder,
  getPatientOrders,
  getPatientOrderById,
  acceptQuotation,
  rejectQuotation,
  cancelOrder,
  adjustInventoryForOrder,
  sendOrderNotification,
};
