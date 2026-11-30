const { z } = require('zod');
const { PharmacyOrder, ORDER_STATUSES, VALID_STATUS_TRANSITIONS } = require('../models/PharmacyOrder');
const { MedicineInventory } = require('../models/MedicineInventory');
const { getFileStream } = require('../services/storageService');
const { adjustInventoryForOrder, sendOrderNotification } = require('./patientOrderController');
const { formatZodErrors } = require('../utils/validation');

const reviewOrderSchema = z.object({
  action: z.enum(['CONFIRM_AVAILABILITY', 'NEEDS_CLARIFICATION', 'REJECT']),
  clarificationMessage: z.string().trim().max(500).optional().default(''),
  rejectionReason: z.string().trim().max(500).optional().default(''),
  items: z
    .array(
      z.object({
        medicineName: z.string().trim().min(1),
        available: z.boolean(),
        confirmedQuantity: z.number().int().min(0).optional(),
        unitPrice: z.number().min(0).optional(),
        inventoryRef: z.string().nullable().optional(),
      })
    )
    .optional(),
});

const quotationSchema = z.object({
  items: z
    .array(
      z.object({
        medicineName: z.string().trim().min(1),
        quantity: z.number().int().min(0),
        unitPrice: z.number().min(0),
      })
    )
    .min(1),
  deliveryCharge: z.number().min(0).default(0),
  taxes: z.number().min(0).default(0),
  notes: z.string().trim().max(500).optional().default(''),
});

const statusUpdateSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  reason: z.string().trim().max(500).optional().default(''),
  paymentStatus: z.enum(['PENDING', 'PAID', 'FAILED']).optional(),
});

const deliveryUpdateSchema = z.object({
  deliveryPartnerName: z.string().trim().max(120).optional().default(''),
  deliveryPartnerPhone: z.string().trim().max(30).optional().default(''),
  trackingReference: z.string().trim().max(120).optional().default(''),
  estimatedDelivery: z.string().nullable().optional(),
  deliveryNotes: z.string().trim().max(500).optional().default(''),
});

/**
 * GET /api/v1/pharmacy/orders
 */
async function getPharmacyOrders(req, res, next) {
  try {
    const { status, category } = req.query;
    const filter = { pharmacy: req.user.sub };

    if (status && ORDER_STATUSES.includes(status)) {
      filter.status = status;
    } else if (category === 'requests') {
      filter.status = { $in: ['REQUEST_SUBMITTED', 'AWAITING_PHARMACY_CONFIRMATION', 'NEEDS_CLARIFICATION'] };
    } else if (category === 'active') {
      filter.status = {
        $in: ['QUOTATION_SENT', 'AWAITING_PATIENT_CONFIRMATION', 'ACCEPTED', 'PREPARING', 'READY_FOR_DISPATCH', 'OUT_FOR_DELIVERY'],
      };
    } else if (category === 'history') {
      filter.status = { $in: ['DELIVERED', 'REJECTED', 'CANCELLED'] };
    }

    const orders = await PharmacyOrder.find(filter)
      .sort({ createdAt: -1 })
      .populate('patient', 'name phone')
      .populate('prescription', 'title doctorName sourceType prescriptionDate originalFileName storageKey')
      .lean();

    return res.status(200).json({
      success: true,
      message: 'Pharmacy orders retrieved',
      data: { orders },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/pharmacy/orders/:id
 */
async function getPharmacyOrderById(req, res, next) {
  try {
    const order = await PharmacyOrder.findOne({
      _id: req.params.id,
      pharmacy: req.user.sub,
    })
      .populate('patient', 'name phone')
      .populate('prescription', 'title doctorName clinicOrHospital sourceType prescriptionDate originalFileName storageKey mimeType medications')
      .lean();

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // Match inventory items for convenience (does not alter prescription!)
    const inventory = await MedicineInventory.find({
      pharmacy: req.user.sub,
      isActive: true,
    }).lean();

    const now = new Date();
    const enrichedInventory = inventory.map((m) => ({
      ...m,
      isExpired: Boolean(m.expiryDate && new Date(m.expiryDate) < now),
    }));

    return res.status(200).json({
      success: true,
      message: 'Pharmacy order details retrieved',
      data: { order, inventory: enrichedInventory },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/pharmacy/orders/:id/prescription-file
 * Securely stream original prescription document to the assigned pharmacy only.
 */
async function getOrderPrescriptionFile(req, res, next) {
  try {
    const order = await PharmacyOrder.findOne({
      _id: req.params.id,
      pharmacy: req.user.sub,
    })
      .populate('prescription')
      .lean();

    if (!order || !order.prescription) {
      return res.status(404).json({ success: false, message: 'Order or prescription not found' });
    }

    const rx = order.prescription;
    if (!rx.storageKey) {
      return res.status(404).json({
        success: false,
        message: 'This prescription does not have an attached file document.',
      });
    }

    res.setHeader('Content-Type', rx.mimeType || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(rx.originalFileName || 'prescription')}"`);

    const stream = await getFileStream(rx.storageKey);
    stream.pipe(res);
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/pharmacy/orders/:id/review
 */
async function reviewOrder(req, res, next) {
  try {
    const parsed = reviewOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: formatZodErrors(parsed.error),
      });
    }

    const order = await PharmacyOrder.findOne({
      _id: req.params.id,
      pharmacy: req.user.sub,
    });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const reviewableStatuses = ['REQUEST_SUBMITTED', 'AWAITING_PHARMACY_CONFIRMATION', 'NEEDS_CLARIFICATION'];
    if (!reviewableStatuses.includes(order.status)) {
      return res.status(400).json({
        success: false,
        message: `Order cannot be reviewed in status ${order.status}`,
      });
    }

    const { action, clarificationMessage, rejectionReason, items } = parsed.data;
    const prevStatus = order.status;

    // Update item availability without changing prescribed medicine names
    if (Array.isArray(items) && items.length > 0) {
      order.items.forEach((orderItem) => {
        const match = items.find((i) => i.medicineName.toLowerCase() === orderItem.medicineName.toLowerCase());
        if (match) {
          orderItem.available = match.available;
          if (match.confirmedQuantity !== undefined) {
            orderItem.confirmedQuantity = match.confirmedQuantity;
          }
          if (match.unitPrice !== undefined) {
            orderItem.unitPrice = match.unitPrice;
          }
          if (match.inventoryRef !== undefined) {
            orderItem.inventoryRef = match.inventoryRef || null;
          }
        }
      });
    }

    if (action === 'REJECT') {
      if (!rejectionReason || rejectionReason.length < 3) {
        return res.status(400).json({ success: false, message: 'Rejection reason is required' });
      }
      order.status = 'REJECTED';
      order.rejectionReason = rejectionReason;
      order.statusHistory.push({
        previousStatus: prevStatus,
        newStatus: 'REJECTED',
        updatedBy: req.user.sub,
        reason: rejectionReason,
        timestamp: new Date(),
      });
      await order.save();

      await sendOrderNotification({
        recipientId: order.patient,
        title: 'Prescription Order Rejected',
        message: `Your prescription order was rejected by the pharmacy: ${rejectionReason}`,
      });
    } else if (action === 'NEEDS_CLARIFICATION') {
      if (!clarificationMessage || clarificationMessage.length < 3) {
        return res.status(400).json({ success: false, message: 'Clarification message is required' });
      }
      order.status = 'NEEDS_CLARIFICATION';
      order.clarificationMessage = clarificationMessage;
      order.statusHistory.push({
        previousStatus: prevStatus,
        newStatus: 'NEEDS_CLARIFICATION',
        updatedBy: req.user.sub,
        reason: clarificationMessage,
        timestamp: new Date(),
      });
      await order.save();

      await sendOrderNotification({
        recipientId: order.patient,
        title: 'Pharmacy Requested Clarification',
        message: `The pharmacy needs clarification on your order: ${clarificationMessage}`,
      });
    } else {
      order.status = 'AWAITING_PHARMACY_CONFIRMATION';
      if (prevStatus !== 'AWAITING_PHARMACY_CONFIRMATION') {
        order.statusHistory.push({
          previousStatus: prevStatus,
          newStatus: 'AWAITING_PHARMACY_CONFIRMATION',
          updatedBy: req.user.sub,
          reason: 'Pharmacy reviewed item availability',
          timestamp: new Date(),
        });
      }
      await order.save();
    }

    return res.status(200).json({
      success: true,
      message: 'Order review saved',
      data: { order },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/pharmacy/orders/:id/quotation
 */
async function sendQuotation(req, res, next) {
  try {
    const parsed = quotationSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: formatZodErrors(parsed.error),
      });
    }

    const order = await PharmacyOrder.findOne({
      _id: req.params.id,
      pharmacy: req.user.sub,
    });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const quotableStatuses = ['REQUEST_SUBMITTED', 'AWAITING_PHARMACY_CONFIRMATION', 'NEEDS_CLARIFICATION'];
    if (!quotableStatuses.includes(order.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot send quotation when order status is ${order.status}`,
      });
    }

    const { items, deliveryCharge, taxes, notes } = parsed.data;
    const quotationItems = items.map((i) => ({
      medicineName: i.medicineName,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      subtotal: Number((i.quantity * i.unitPrice).toFixed(2)),
    }));

    const subtotal = Number(
      quotationItems.reduce((sum, i) => sum + i.subtotal, 0).toFixed(2)
    );
    const totalAmount = Number((subtotal + deliveryCharge + taxes).toFixed(2));

    order.quotation = {
      items: quotationItems,
      subtotal,
      deliveryCharge,
      taxes,
      totalAmount,
      notes,
      sentAt: new Date(),
    };

    const prevStatus = order.status;
    order.status = 'QUOTATION_SENT';
    order.statusHistory.push({
      previousStatus: prevStatus,
      newStatus: 'QUOTATION_SENT',
      updatedBy: req.user.sub,
      reason: `Quotation sent for ₹${totalAmount}`,
      timestamp: new Date(),
    });

    await order.save();

    await sendOrderNotification({
      recipientId: order.patient,
      title: 'Order Quotation Received',
      message: `The pharmacy sent a quotation of ₹${totalAmount} for your order. Please review and confirm.`,
    });

    return res.status(200).json({
      success: true,
      message: 'Quotation sent to patient',
      data: { order },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/pharmacy/orders/:id/status
 */
async function updateOrderStatus(req, res, next) {
  try {
    const parsed = statusUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: formatZodErrors(parsed.error),
      });
    }

    const { status: newStatus, reason, paymentStatus } = parsed.data;
    const order = await PharmacyOrder.findOne({
      _id: req.params.id,
      pharmacy: req.user.sub,
    });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (order.status === newStatus) {
      return res.status(400).json({
        success: false,
        message: `Order is already in ${newStatus} status`,
      });
    }

    const allowedNext = VALID_STATUS_TRANSITIONS[order.status] || [];
    if (!allowedNext.includes(newStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from ${order.status} to ${newStatus}`,
      });
    }

    const prevStatus = order.status;
    if (newStatus === 'REJECTED' && ['ACCEPTED', 'PREPARING', 'READY_FOR_DISPATCH'].includes(prevStatus)) {
      await adjustInventoryForOrder(order, 'RELEASE');
    }

    if (newStatus === 'REJECTED') {
      order.rejectionReason = reason || 'Rejected by pharmacy';
    }

    if (newStatus === 'DELIVERED') {
      order.deliveryDetails = {
        ...(order.deliveryDetails?.toObject ? order.deliveryDetails.toObject() : order.deliveryDetails || {}),
        deliveredAt: new Date(),
      };
      if (paymentStatus) {
        order.paymentStatus = paymentStatus;
      }
    }

    order.status = newStatus;
    order.statusHistory.push({
      previousStatus: prevStatus,
      newStatus,
      updatedBy: req.user.sub,
      reason: reason || `Status updated to ${newStatus}`,
      timestamp: new Date(),
    });

    await order.save();

    await sendOrderNotification({
      recipientId: order.patient,
      title: `Order Update: ${newStatus.replace(/_/g, ' ')}`,
      message: `Your pharmacy order status changed from ${prevStatus.replace(/_/g, ' ')} to ${newStatus.replace(/_/g, ' ')}.`,
    });

    return res.status(200).json({
      success: true,
      message: `Order status updated to ${newStatus}`,
      data: { order },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/pharmacy/orders/:id/delivery
 */
async function updateDelivery(req, res, next) {
  try {
    const parsed = deliveryUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: formatZodErrors(parsed.error),
      });
    }

    const order = await PharmacyOrder.findOne({
      _id: req.params.id,
      pharmacy: req.user.sub,
    });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const { deliveryPartnerName, deliveryPartnerPhone, trackingReference, estimatedDelivery, deliveryNotes } =
      parsed.data;

    let parsedEstimate = order.deliveryDetails?.estimatedDelivery || null;
    if (estimatedDelivery !== undefined) {
      if (estimatedDelivery === null || estimatedDelivery === '') {
        parsedEstimate = null;
      } else {
        const d = new Date(estimatedDelivery);
        if (Number.isNaN(d.getTime())) {
          return res.status(400).json({ success: false, message: 'Invalid estimated delivery date' });
        }
        parsedEstimate = d;
      }
    }

    order.deliveryDetails = {
      ...(order.deliveryDetails?.toObject ? order.deliveryDetails.toObject() : order.deliveryDetails || {}),
      deliveryPartnerName,
      deliveryPartnerPhone,
      trackingReference,
      estimatedDelivery: parsedEstimate,
      deliveryNotes,
    };

    await order.save();

    return res.status(200).json({
      success: true,
      message: 'Delivery details updated',
      data: { order },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getPharmacyOrders,
  getPharmacyOrderById,
  getOrderPrescriptionFile,
  reviewOrder,
  sendQuotation,
  updateOrderStatus,
  updateDelivery,
};
