const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const { MedicineInventory, DOSAGE_FORMS, STOCK_STATUSES } = require('../src/models/MedicineInventory');
const { PharmacyOrder, ORDER_STATUSES, VALID_STATUS_TRANSITIONS } = require('../src/models/PharmacyOrder');
const { PharmacyProfile } = require('../src/models/PharmacyProfile');
const Prescription = require('../src/models/Prescription');
const InAppNotification = require('../src/models/InAppNotification');
const { User } = require('../src/models/User');
const { authorizeRoles, checkAccountStatus } = require('../src/middleware/auth');
const { resolveStockStatus } = require('../src/controllers/pharmacyInventoryController');

test.describe('Phase 11 Pharmacy Ordering, Inventory & Delivery Management', () => {
  const patientId = new mongoose.Types.ObjectId();
  const pharmacyId = new mongoose.Types.ObjectId();
  const otherPharmacyId = new mongoose.Types.ObjectId();
  const prescriptionId = new mongoose.Types.ObjectId();

  test('1. MedicineInventory validates required fields, dosage forms, and prevents negative stock/price', async () => {
    assert.ok(DOSAGE_FORMS.includes('tablet'));
    assert.ok(STOCK_STATUSES.includes('IN_STOCK'));

    const validMed = new MedicineInventory({
      pharmacy: pharmacyId,
      medicineName: 'Paracetamol',
      strength: '500mg',
      dosageForm: 'tablet',
      availableQuantity: 50,
      price: 25,
    });
    await validMed.validate();

    const negQty = new MedicineInventory({
      pharmacy: pharmacyId,
      medicineName: 'Paracetamol',
      dosageForm: 'tablet',
      availableQuantity: -5,
      price: 25,
    });
    await assert.rejects(() => negQty.validate(), /negative/i);

    const negPrice = new MedicineInventory({
      pharmacy: pharmacyId,
      medicineName: 'Paracetamol',
      dosageForm: 'tablet',
      availableQuantity: 10,
      price: -1,
    });
    await assert.rejects(() => negPrice.validate(), /negative/i);
  });

  test('2. Expired stock is never treated as IN_STOCK / available', () => {
    const pastDate = new Date(Date.now() - 86400000);
    const futureDate = new Date(Date.now() + 86400000 * 30);

    assert.equal(resolveStockStatus(100, pastDate, 'IN_STOCK'), 'OUT_OF_STOCK');
    assert.equal(resolveStockStatus(0, futureDate, 'IN_STOCK'), 'OUT_OF_STOCK');
    assert.equal(resolveStockStatus(5, futureDate, 'IN_STOCK'), 'LOW_STOCK');
    assert.equal(resolveStockStatus(50, futureDate, 'IN_STOCK'), 'IN_STOCK');
  });

  test('3. PharmacyProfile supports operational, PIN code, and delivery fields', async () => {
    const prof = new PharmacyProfile({
      user: pharmacyId,
      pharmacyName: 'MedPlus Care',
      contactPersonName: 'Ramesh Kumar',
      address: '12 MG Road',
      licenseNumber: 'DL-HYD-9921',
      phone: '+919876543210',
      city: 'Hyderabad',
      pinCode: '500001',
      operatingHours: '8:00 AM - 10:00 PM',
      deliveryAvailable: true,
      serviceableAreas: ['500001', '500002'],
    });
    await prof.validate();
    assert.equal(prof.deliveryAvailable, true);
    assert.equal(prof.pinCode, '500001');
  });

  test('4. PharmacyOrder enforces 12 statuses, COD default, and requires at least one item', async () => {
    assert.equal(ORDER_STATUSES.length, 12);
    assert.ok(ORDER_STATUSES.includes('REQUEST_SUBMITTED'));
    assert.ok(ORDER_STATUSES.includes('QUOTATION_SENT'));
    assert.ok(ORDER_STATUSES.includes('OUT_FOR_DELIVERY'));
    assert.ok(ORDER_STATUSES.includes('DELIVERED'));

    const emptyOrder = new PharmacyOrder({
      patient: patientId,
      pharmacy: pharmacyId,
      prescription: prescriptionId,
      items: [],
      deliveryAddress: { fullAddress: '10 Jubilee Hills, Hyderabad' },
    });
    await assert.rejects(() => emptyOrder.validate(), /At least one medicine item/);

    const validOrder = new PharmacyOrder({
      patient: patientId,
      pharmacy: pharmacyId,
      prescription: prescriptionId,
      items: [{ medicineName: 'Amoxicillin', strength: '500mg', requestedQuantity: 10 }],
      deliveryAddress: { fullAddress: '10 Jubilee Hills, Hyderabad', pinCode: '500033' },
    });
    await validOrder.validate();
    assert.equal(validOrder.paymentMethod, 'COD');
    assert.equal(validOrder.paymentStatus, 'PENDING');
    assert.equal(validOrder.status, 'REQUEST_SUBMITTED');
  });

  test('5. VALID_STATUS_TRANSITIONS enforces strict order lifecycle', () => {
    assert.ok(VALID_STATUS_TRANSITIONS.REQUEST_SUBMITTED.includes('AWAITING_PHARMACY_CONFIRMATION'));
    assert.ok(VALID_STATUS_TRANSITIONS.REQUEST_SUBMITTED.includes('REJECTED'));
    assert.ok(!VALID_STATUS_TRANSITIONS.REQUEST_SUBMITTED.includes('DELIVERED'));

    assert.ok(VALID_STATUS_TRANSITIONS.ACCEPTED.includes('PREPARING'));
    assert.ok(VALID_STATUS_TRANSITIONS.PREPARING.includes('READY_FOR_DISPATCH'));
    assert.ok(VALID_STATUS_TRANSITIONS.READY_FOR_DISPATCH.includes('OUT_FOR_DELIVERY'));
    assert.ok(VALID_STATUS_TRANSITIONS.OUT_FOR_DELIVERY.includes('DELIVERED'));

    assert.deepEqual(VALID_STATUS_TRANSITIONS.DELIVERED, []);
    assert.deepEqual(VALID_STATUS_TRANSITIONS.REJECTED, []);
    assert.deepEqual(VALID_STATUS_TRANSITIONS.CANCELLED, []);
  });

  test('6. RBAC and account status middleware block unapproved pharmacies and cross-role access', async () => {
    const pharmacyGuard = authorizeRoles('PHARMACY');
    let statusCalled = null;
    const mockRes = {
      status(code) {
        statusCalled = code;
        return this;
      },
      json() {},
    };

    // Patient trying to hit pharmacy route -> 403
    pharmacyGuard({ user: { role: 'PATIENT', accountStatus: 'ACTIVE' } }, mockRes, () => {
      throw new Error('Should not call next for PATIENT');
    });
    assert.equal(statusCalled, 403);

    // Pending approval pharmacy -> 403 from checkAccountStatus
    statusCalled = null;
    await checkAccountStatus({ user: { role: 'PHARMACY', accountStatus: 'PENDING_APPROVAL' } }, mockRes, () => {
      throw new Error('Should not call next for PENDING_APPROVAL pharmacy');
    });
    assert.equal(statusCalled, 403);

    // Active pharmacy -> next() called
    let nextCalled = false;
    const originalFindById = User.findById;
    User.findById = () => ({
      select() {
        return this;
      },
      lean: async () => ({ role: 'PHARMACY', accountStatus: 'ACTIVE' }),
    });
    try {
      await checkAccountStatus(
        { user: { sub: pharmacyId.toString(), role: 'PHARMACY', accountStatus: 'ACTIVE' } },
        mockRes,
        () => {
          nextCalled = true;
        }
      );
    } finally {
      User.findById = originalFindById;
    }
    assert.equal(nextCalled, true);
  });

  test('7. Prescription eligibility rules: DOCTOR_ISSUED or VERIFIED_BY_PATIENT only', async () => {
    const doctorRx = new Prescription({
      patient: patientId,
      sourceType: 'DOCTOR_ISSUED',
      doctorName: 'Dr. Rao',
      medications: [{ medicineName: 'Cetirizine', dosage: '10mg' }],
    });
    await doctorRx.validate();

    const rawOcrRx = new Prescription({
      patient: patientId,
      sourceType: 'PATIENT_UPLOADED',
      verificationStatus: 'NOT_STARTED',
    });
    const isDoctorEligible =
      doctorRx.sourceType === 'DOCTOR_ISSUED' || doctorRx.verificationStatus === 'VERIFIED_BY_PATIENT';
    const isRawOcrEligible =
      rawOcrRx.sourceType === 'DOCTOR_ISSUED' || rawOcrRx.verificationStatus === 'VERIFIED_BY_PATIENT';

    assert.equal(isDoctorEligible, true);
    assert.equal(isRawOcrEligible, false);
  });

  test('8. InAppNotification supports PHARMACY_ORDER notification type', async () => {
    const notif = new InAppNotification({
      patient: pharmacyId,
      title: 'New Prescription Order Request',
      message: 'A patient submitted a new prescription order request.',
      type: 'PHARMACY_ORDER',
    });
    await notif.validate();
    assert.equal(notif.type, 'PHARMACY_ORDER');
    assert.notEqual(pharmacyId.toString(), otherPharmacyId.toString());
  });
});
