const { z } = require('zod');
const { MedicineInventory, DOSAGE_FORMS, STOCK_STATUSES } = require('../models/MedicineInventory');
const { formatZodErrors } = require('../utils/validation');

const medicineSchema = z.object({
  medicineName: z.string({ required_error: 'Medicine name is required' }).trim().min(1).max(200),
  brandName: z.string().trim().max(150).optional().default(''),
  genericName: z.string().trim().max(150).optional().default(''),
  strength: z.string().trim().max(80).optional().default(''),
  dosageForm: z.enum(DOSAGE_FORMS, {
    errorMap: () => ({ message: `Dosage form must be one of: ${DOSAGE_FORMS.join(', ')}` }),
  }),
  manufacturer: z.string().trim().max(150).optional().default(''),
  availableQuantity: z
    .number({ invalid_type_error: 'Available quantity must be a number' })
    .min(0, 'Stock quantity cannot be negative'),
  stockStatus: z.enum(STOCK_STATUSES).optional(),
  expiryDate: z.string().nullable().optional(),
  price: z
    .number({ invalid_type_error: 'Price must be a number' })
    .min(0, 'Price cannot be negative'),
  prescriptionRequired: z.boolean().optional().default(false),
});

const updateMedicineSchema = medicineSchema.partial();

/**
 * Determine effective stock status.
 * Expired medicines are NEVER treated as available / IN_STOCK.
 */
function resolveStockStatus(quantity, expiryDate, requestedStatus) {
  if (expiryDate && new Date(expiryDate) < new Date()) {
    return 'OUT_OF_STOCK';
  }
  if (quantity <= 0) {
    return 'OUT_OF_STOCK';
  }
  if (requestedStatus === 'OUT_OF_STOCK') {
    return 'OUT_OF_STOCK';
  }
  if (quantity <= 10) {
    return 'LOW_STOCK';
  }
  return requestedStatus || 'IN_STOCK';
}

/**
 * POST /api/v1/pharmacy/inventory
 */
async function addMedicine(req, res, next) {
  try {
    const parsed = medicineSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: formatZodErrors(parsed.error),
      });
    }

    const data = parsed.data;
    const expiryDate = data.expiryDate ? new Date(data.expiryDate) : null;
    if (expiryDate && Number.isNaN(expiryDate.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid expiry date' });
    }

    const stockStatus = resolveStockStatus(data.availableQuantity, expiryDate, data.stockStatus);

    const item = await MedicineInventory.create({
      pharmacy: req.user.sub,
      medicineName: data.medicineName,
      brandName: data.brandName,
      genericName: data.genericName,
      strength: data.strength,
      dosageForm: data.dosageForm,
      manufacturer: data.manufacturer,
      availableQuantity: data.availableQuantity,
      stockStatus,
      expiryDate,
      price: data.price,
      prescriptionRequired: data.prescriptionRequired,
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      message: 'Medicine added to inventory',
      data: { medicine: item },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/pharmacy/inventory
 */
async function getInventory(req, res, next) {
  try {
    const { search, stockStatus, includeInactive } = req.query;
    const filter = { pharmacy: req.user.sub };

    if (includeInactive !== 'true') {
      filter.isActive = true;
    }

    if (stockStatus && STOCK_STATUSES.includes(stockStatus)) {
      filter.stockStatus = stockStatus;
    }

    if (search && typeof search === 'string' && search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { medicineName: regex },
        { brandName: regex },
        { genericName: regex },
        { manufacturer: regex },
      ];
    }

    const medicines = await MedicineInventory.find(filter).sort({ updatedAt: -1 }).lean();

    const now = new Date();
    const enriched = medicines.map((m) => ({
      ...m,
      isExpired: Boolean(m.expiryDate && new Date(m.expiryDate) < now),
    }));

    return res.status(200).json({
      success: true,
      message: 'Inventory retrieved',
      data: { medicines: enriched },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/pharmacy/inventory/:id
 */
async function getMedicineById(req, res, next) {
  try {
    const medicine = await MedicineInventory.findOne({
      _id: req.params.id,
      pharmacy: req.user.sub,
    }).lean();

    if (!medicine) {
      return res.status(404).json({ success: false, message: 'Medicine not found in inventory' });
    }

    return res.status(200).json({
      success: true,
      message: 'Medicine retrieved',
      data: {
        medicine: {
          ...medicine,
          isExpired: Boolean(medicine.expiryDate && new Date(medicine.expiryDate) < new Date()),
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/v1/pharmacy/inventory/:id
 */
async function updateMedicine(req, res, next) {
  try {
    const parsed = updateMedicineSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: formatZodErrors(parsed.error),
      });
    }

    const existing = await MedicineInventory.findOne({
      _id: req.params.id,
      pharmacy: req.user.sub,
    });

    if (!existing) {
      return res.status(404).json({ success: false, message: 'Medicine not found in inventory' });
    }

    const data = parsed.data;
    if (data.expiryDate !== undefined) {
      if (data.expiryDate === null || data.expiryDate === '') {
        existing.expiryDate = null;
      } else {
        const parsedDate = new Date(data.expiryDate);
        if (Number.isNaN(parsedDate.getTime())) {
          return res.status(400).json({ success: false, message: 'Invalid expiry date' });
        }
        existing.expiryDate = parsedDate;
      }
    }

    const fields = [
      'medicineName',
      'brandName',
      'genericName',
      'strength',
      'dosageForm',
      'manufacturer',
      'availableQuantity',
      'price',
      'prescriptionRequired',
    ];
    for (const f of fields) {
      if (data[f] !== undefined) {
        existing[f] = data[f];
      }
    }

    existing.stockStatus = resolveStockStatus(
      existing.availableQuantity,
      existing.expiryDate,
      data.stockStatus
    );

    await existing.save();

    return res.status(200).json({
      success: true,
      message: 'Medicine updated',
      data: { medicine: existing },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/v1/pharmacy/inventory/:id (soft-deactivate)
 */
async function deactivateMedicine(req, res, next) {
  try {
    const medicine = await MedicineInventory.findOneAndUpdate(
      { _id: req.params.id, pharmacy: req.user.sub },
      { $set: { isActive: false } },
      { new: true }
    ).lean();

    if (!medicine) {
      return res.status(404).json({ success: false, message: 'Medicine not found in inventory' });
    }

    return res.status(200).json({
      success: true,
      message: 'Medicine deactivated from inventory',
      data: { medicine },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  addMedicine,
  getInventory,
  getMedicineById,
  updateMedicine,
  deactivateMedicine,
  resolveStockStatus,
};
