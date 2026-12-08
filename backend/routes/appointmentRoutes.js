const express = require('express');
const {
  createAppointment,
  getMyAppointments,
  getAllAppointments,
  cancelAppointment,
  updateAppointmentStatus,
} = require('../controllers/appointmentController');
const { authGuard } = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const { validateAppointment } = require('../middleware/validateAppointment');

const router = express.Router();

router.get('/', authGuard, authorize('doctor'), getAllAppointments);

router.post(
  '/',
  authGuard,
  authorize('patient'),
  validateAppointment,
  createAppointment
);
router.get('/my', authGuard, authorize('patient'), getMyAppointments);
router.patch('/:id/cancel', authGuard, authorize('patient'), cancelAppointment);
router.patch('/:id/status', authGuard, authorize('doctor'), updateAppointmentStatus);

module.exports = router;
