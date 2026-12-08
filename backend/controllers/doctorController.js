const mongoose = require('mongoose');
const { tempDoctors } = require('../data/tempStore');

function getDoctors(_req, res) {
  return res.status(200).json({
    success: true,
    message: 'Doctors fetched successfully',
    data: tempDoctors,
  });
}

function updateDoctorAvailability(req, res) {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid doctor ID',
    });
  }

  const doctor = tempDoctors.find((doc) => doc._id === id);
  if (!doctor) {
    return res.status(404).json({
      success: false,
      message: 'Doctor not found',
    });
  }

  const { isAvailable, availableSlots } = req.body || {};
  if (typeof isAvailable === 'boolean') {
    doctor.isAvailable = isAvailable;
  }
  if (Array.isArray(availableSlots)) {
    doctor.availableSlots = availableSlots;
  }

  return res.status(200).json({
    success: true,
    message: 'Doctor availability updated successfully',
    data: doctor,
  });
}

module.exports = { getDoctors, updateDoctorAvailability };
