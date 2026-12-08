const Doctor = require('../models/Doctor');
const {
  getCachedDoctors,
  setCachedDoctors,
  invalidateDoctorCache,
} = require('../utils/doctorCache');

async function getDoctors(_req, res, next) {
  try {
    const cachedDoctors = getCachedDoctors();
    if (cachedDoctors) {
      res.set('X-Cache', 'HIT');
      return res.status(200).json({
        success: true,
        message: 'Doctors fetched successfully',
        data: cachedDoctors,
      });
    }

    const doctors = await Doctor.find().sort({ createdAt: 1 }).lean();
    setCachedDoctors(doctors);

    res.set('X-Cache', 'MISS');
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

    invalidateDoctorCache();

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
