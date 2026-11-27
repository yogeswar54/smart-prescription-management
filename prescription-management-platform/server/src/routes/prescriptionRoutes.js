const express = require('express');
const {
  getPrescriptions,
  getPrescriptionById,
  createPrescription,
  updatePrescription,
  deletePrescription,
} = require('../controllers/prescriptionController');
const { authenticateUser } = require('../middleware/auth');

const router = express.Router();

// All prescription routes require authenticated session
router.use(authenticateUser);

router.route('/')
  .get(getPrescriptions)
  .post(createPrescription);

router.route('/:id')
  .get(getPrescriptionById)
  .patch(updatePrescription)
  .delete(deletePrescription);

module.exports = router;
