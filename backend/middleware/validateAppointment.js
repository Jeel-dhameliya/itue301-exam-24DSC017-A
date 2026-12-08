const mongoose = require('mongoose');

const ALLOWED_TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
];

const ALLOWED_VISIT_TYPES = ['in-person', 'video'];

function validateAppointment(req, res, next) {
  const { doctorId, date, timeSlot, visitType } = req.body || {};

  if (!doctorId || !mongoose.Types.ObjectId.isValid(doctorId)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid doctorId: must be a valid MongoDB ObjectId',
    });
  }

  if (!date || typeof date !== 'string') {
    return res.status(400).json({
      success: false,
      message: 'Invalid date: appointment date is required',
    });
  }

  const dateOnly = date.split('T')[0];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid date format: expected YYYY-MM-DD',
    });
  }

  const parsedDate = new Date(`${dateOnly}T00:00:00`);
  if (Number.isNaN(parsedDate.getTime())) {
    return res.status(400).json({
      success: false,
      message: 'Invalid date value',
    });
  }

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(now.getDate()).padStart(2, '0')}`;

  if (dateOnly < todayStr) {
    return res.status(400).json({
      success: false,
      message: 'Appointment date cannot be in the past',
    });
  }

  if (!ALLOWED_TIME_SLOTS.includes(timeSlot)) {
    return res.status(400).json({
      success: false,
      message: `Invalid timeSlot. Allowed slots: ${ALLOWED_TIME_SLOTS.join(', ')}`,
    });
  }

  if (!ALLOWED_VISIT_TYPES.includes(visitType)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid visitType: must be in-person or video',
    });
  }

  return next();
}

module.exports = {
  validateAppointment,
  ALLOWED_TIME_SLOTS,
  ALLOWED_VISIT_TYPES,
};
