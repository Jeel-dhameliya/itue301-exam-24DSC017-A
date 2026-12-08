const mongoose = require('mongoose');
const { tempAppointments, tempDoctors } = require('../data/tempStore');

const ALLOWED_STATUSES = [
  'booked',
  'checked-in',
  'in-consultation',
  'completed',
  'cancelled',
];

function createAppointment(req, res) {
  const { doctorId, date, timeSlot, visitType } = req.body;

  const doctor = tempDoctors.find((doc) => doc._id === doctorId);
  if (!doctor) {
    return res.status(404).json({
      success: false,
      message: 'Doctor not found',
    });
  }

  const dateOnly = date.split('T')[0];
  const duplicate = tempAppointments.find(
    (appt) =>
      appt.doctorId === doctorId &&
      appt.date === dateOnly &&
      appt.timeSlot === timeSlot &&
      appt.status !== 'cancelled'
  );

  if (duplicate) {
    return res.status(409).json({
      success: false,
      message: 'Selected time slot is already booked',
    });
  }

  const fee =
    visitType === 'video'
      ? Math.round(doctor.consultationFee * 0.8)
      : doctor.consultationFee;

  const appointment = {
    _id: new mongoose.Types.ObjectId().toString(),
    appointmentNo: `MS-${1001 + tempAppointments.length}`,
    patientId: req.user.id,
    doctorId: doctor._id,
    doctorName: doctor.name,
    date: dateOnly,
    timeSlot,
    visitType,
    status: 'booked',
    fee,
  };

  tempAppointments.push(appointment);

  return res.status(201).json({
    success: true,
    message: 'Appointment booked successfully',
    data: appointment,
  });
}

function getMyAppointments(req, res) {
  const mine = tempAppointments.filter(
    (appt) => appt.patientId === req.user.id
  );

  return res.status(200).json({
    success: true,
    message: 'Appointments fetched successfully',
    data: mine,
  });
}

function cancelAppointment(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid appointment ID',
    });
  }

  const appointment = tempAppointments.find((appt) => appt._id === id);
  if (!appointment) {
    return res.status(404).json({
      success: false,
      message: 'Appointment not found',
    });
  }

  if (appointment.patientId !== req.user.id) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: you can only cancel your own appointments',
    });
  }

  if (appointment.status !== 'booked') {
    return res.status(400).json({
      success: false,
      message: 'Only booked appointments can be cancelled',
    });
  }

  appointment.status = 'cancelled';

  return res.status(200).json({
    success: true,
    message: 'Appointment cancelled successfully',
    data: appointment,
  });
}

function updateAppointmentStatus(req, res) {
  const { id } = req.params;
  const { status } = req.body || {};

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid appointment ID',
    });
  }

  if (!ALLOWED_STATUSES.includes(status)) {
    return res.status(400).json({
      success: false,
      message: `Invalid status. Allowed values: ${ALLOWED_STATUSES.join(', ')}`,
    });
  }

  const appointment = tempAppointments.find((appt) => appt._id === id);
  if (!appointment) {
    return res.status(404).json({
      success: false,
      message: 'Appointment not found',
    });
  }

  appointment.status = status;

  return res.status(200).json({
    success: true,
    message: 'Appointment status updated successfully',
    data: appointment,
  });
}

module.exports = {
  createAppointment,
  getMyAppointments,
  cancelAppointment,
  updateAppointmentStatus,
};
