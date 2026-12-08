const Doctor = require('../models/Doctor');

async function getDoctors(_req, res, next) {
  try {
    const doctors = await Doctor.find().sort({ createdAt: 1 });
    return res.status(200).json({
      success: true,
      message: 'Doctors fetched successfully',
      data: doctors,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateDoctorAvailability(req, res, next) {
  try {
    const { id } = req.params;
    const { isAvailable, consultationFee } = req.body || {};

    const updates = {};
    if (typeof isAvailable === 'boolean') {
      updates.isAvailable = isAvailable;
    }
    if (consultationFee !== undefined) {
      updates.consultationFee = consultationFee;
    }

    const doctor = await Doctor.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Doctor availability updated successfully',
      data: doctor,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getDoctors, updateDoctorAvailability };
