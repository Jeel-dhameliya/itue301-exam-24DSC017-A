require('dotenv').config();
const mongoose = require('mongoose');
const Doctor = require('../models/Doctor');

const SAMPLE_DOCTORS = [
  {
    name: 'Dr. Ananya Sharma',
    specialization: 'General Physician',
    consultationFee: 500,
    isAvailable: true,
  },
  {
    name: 'Dr. Rohan Mehta',
    specialization: 'Cardiologist',
    consultationFee: 1200,
    isAvailable: true,
  },
  {
    name: 'Dr. Priya Nair',
    specialization: 'Dermatologist',
    consultationFee: 750,
    isAvailable: false,
  },
];

async function seedDoctors({ disconnect = false } = {}) {
  if (mongoose.connection.readyState !== 1) {
    const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/medislot';
    await mongoose.connect(uri);
  }

  const results = [];
  for (const doc of SAMPLE_DOCTORS) {
    const saved = await Doctor.findOneAndUpdate(
      { name: doc.name, specialization: doc.specialization },
      { $setOnInsert: doc },
      { upsert: true, new: true, runValidators: true }
    );
    results.push(saved);
  }

  if (disconnect) {
    await mongoose.disconnect();
  }

  return results;
}

if (require.main === module) {
  seedDoctors({ disconnect: true })
    .then((docs) => {
      console.log(`Seeded/verified ${docs.length} doctors.`);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Doctor seed failed:', err.message);
      process.exit(1);
    });
}

module.exports = { seedDoctors, SAMPLE_DOCTORS };
