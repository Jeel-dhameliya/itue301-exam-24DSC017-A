const mongoose = require('mongoose');

// TEMPORARY IN-MEMORY STORE FOR TASK 3 ROUTE TESTING ONLY.
// Task 4 will replace this with Mongoose schemas, indexes, and MongoDB persistence.
const tempUsers = [];
const tempAppointments = [];

const tempDoctors = [
  {
    _id: new mongoose.Types.ObjectId('65f000000000000000000001').toString(),
    name: 'Dr. Ananya Sharma',
    specialty: 'General Physician',
    consultationFee: 500,
    isAvailable: true,
    availableSlots: [
      '09:00',
      '09:30',
      '10:00',
      '10:30',
      '11:00',
      '11:30',
      '12:00',
      '12:30',
    ],
  },
  {
    _id: new mongoose.Types.ObjectId('65f000000000000000000002').toString(),
    name: 'Dr. Rohan Mehta',
    specialty: 'Cardiologist',
    consultationFee: 800,
    isAvailable: true,
    availableSlots: ['09:00', '10:00', '11:00', '12:00'],
  },
];

module.exports = {
  tempUsers,
  tempDoctors,
  tempAppointments,
};
