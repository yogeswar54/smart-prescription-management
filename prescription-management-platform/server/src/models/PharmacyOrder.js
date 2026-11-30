const mongoose = require('mongoose');

/**
 * PharmacyOrder Model – Phase 11
 *
 * Represents a medicine order placed by a patient against a pharmacy,
 * tied to a specific verified prescription.
 *
 * Order lifecycle (12 statuses):
 *   REQUEST_SUBMITTED → AWAITING_PHARMACY_CONFIRMATION
 *     → NEEDS_CLARIFICATION (optional back-and-forth)
 *     → QUOTATION_SENT → AWAITING_PATIENT_CONFIRMATION
 *     → ACCEPTED → PREPARING → READY_FOR_DISPATCH
 *     → OUT_FOR_DELIVERY → DELIVERED
 *
 *   Terminal rejections: REJECTED (pharmacy), CANCELLED (patient)
 *
 * Payment: Cash on Delivery only (no payment gateway).
 * Delivery: Manual status updates (no GPS).
 * Inventory: Stock reserved on ACCEPTED; released on REJECTED/CANCELLED.
 */

const ORDER_STATUSES = [
  'REQUEST_SUBMITTED',
  'AWAITING_PHARMACY_CONFIRMATION',
  'NEEDS_CLARIFICATION',
  'QUOTATION_SENT',
  'AWAITING_PATIENT_CONFIRMATION',
  'ACCEPTED',
  'PREPARING',
  'READY_FOR_DISPATCH',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'REJECTED',
  'CANCELLED',
];

/** Which transitions are permitted from each status (pharmacy side) */
const VALID_STATUS_TRANSITIONS = {
  REQUEST_SUBMITTED: ['AWAITING_PHARMACY_CONFIRMATION', 'REJECTED'],
  AWAITING_PHARMACY_CONFIRMATION: ['QUOTATION_SENT', 'NEEDS_CLARIFICATION', 'REJECTED'],
  NEEDS_CLARIFICATION: ['QUOTATION_SENT', 'REJECTED'],
  QUOTATION_SENT: ['AWAITING_PATIENT_CONFIRMATION'],
  AWAITING_PATIENT_CONFIRMATION: ['ACCEPTED', 'REJECTED'],
  ACCEPTED: ['PREPARING'],
  PREPARING: ['READY_FOR_DISPATCH'],
  READY_FOR_DISPATCH: ['OUT_FOR_DELIVERY'],
  OUT_FOR_DELIVERY: ['DELIVERED'],
  DELIVERED: [],
  REJECTED: [],
  CANCELLED: [],
};

const orderItemSchema = new mongoose.Schema(
  {
    medicineName: { type: String, required: true, trim: true },
    strength: { type: String, trim: true, default: '' },
    dosageForm: { type: String, trim: true, default: '' },
    requestedQuantity: { type: Number, min: 1, default: 1 },
    confirmedQuantity: { type: Number, min: 0, default: null },
    unitPrice: { type: Number, min: 0, default: null },
    available: { type: Boolean, default: null },
    inventoryRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MedicineInventory',
      default: null,
    },
  },
  { _id: false }
);

const quotationItemSchema = new mongoose.Schema(
  {
    medicineName: { type: String, required: true, trim: true },
    quantity: { type: Number, min: 0, required: true },
    unitPrice: { type: Number, min: 0, required: true },
    subtotal: { type: Number, min: 0, required: true },
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    previousStatus: { type: String, enum: ORDER_STATUSES, default: null },
    newStatus: { type: String, enum: ORDER_STATUSES, required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, trim: true, default: '' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const deliveryDetailsSchema = new mongoose.Schema(
  {
    deliveryPartnerName: { type: String, trim: true, default: '' },
    deliveryPartnerPhone: { type: String, trim: true, default: '' },
    trackingReference: { type: String, trim: true, default: '' },
    estimatedDelivery: { type: Date, default: null },
    deliveryNotes: { type: String, trim: true, default: '' },
    deliveredAt: { type: Date, default: null },
  },
  { _id: false }
);

const pharmacyOrderSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    pharmacy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    prescription: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Prescription',
      required: true,
    },

    // Items requested from the prescription
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (v) => Array.isArray(v) && v.length > 0,
        message: 'At least one medicine item is required',
      },
    },

    deliveryAddress: {
      fullAddress: { type: String, required: true, trim: true },
      city: { type: String, trim: true, default: '' },
      pinCode: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' },
    },

    // Quotation sent by pharmacy
    quotation: {
      items: { type: [quotationItemSchema], default: [] },
      subtotal: { type: Number, min: 0, default: 0 },
      deliveryCharge: { type: Number, min: 0, default: 0 },
      taxes: { type: Number, min: 0, default: 0 },
      totalAmount: { type: Number, min: 0, default: 0 },
      notes: { type: String, trim: true, default: '' },
      sentAt: { type: Date, default: null },
    },

    paymentMethod: {
      type: String,
      enum: ['COD'],
      default: 'COD',
    },

    paymentStatus: {
      type: String,
      enum: ['PENDING', 'PAID', 'FAILED'],
      default: 'PENDING',
    },

    status: {
      type: String,
      enum: {
        values: ORDER_STATUSES,
        message: `Status must be one of: ${ORDER_STATUSES.join(', ')}`,
      },
      default: 'REQUEST_SUBMITTED',
    },

    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },

    rejectionReason: { type: String, trim: true, default: '' },
    cancellationReason: { type: String, trim: true, default: '' },

    // Additional notes from patient
    notes: { type: String, trim: true, default: '' },

    // Clarification message from pharmacy
    clarificationMessage: { type: String, trim: true, default: '' },

    // Delivery info (embedded for simplicity)
    deliveryDetails: {
      type: deliveryDetailsSchema,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
  }
);

pharmacyOrderSchema.index({ patient: 1, status: 1 });
pharmacyOrderSchema.index({ pharmacy: 1, status: 1, createdAt: -1 });
pharmacyOrderSchema.index({ patient: 1, pharmacy: 1, prescription: 1 });

const PharmacyOrder = mongoose.model('PharmacyOrder', pharmacyOrderSchema);

module.exports = { PharmacyOrder, ORDER_STATUSES, VALID_STATUS_TRANSITIONS };
