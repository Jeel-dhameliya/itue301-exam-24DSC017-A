require('dotenv').config();
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const User = require('../models/User');

const DEMO_USERS = [
  {
    name: 'Patient Demo',
    email: 'patient@medislot.clinic',
    passwordPlain: 'patient123',
    phone: '9876543210',
    role: 'patient',
  },
  {
    name: 'Doctor Demo',
    email: 'doctor@medislot.clinic',
    passwordPlain: 'doctor123',
    phone: '9876543211',
    role: 'doctor',
  },
];

async function seedDemoUsers({ disconnect = false } = {}) {
  if (mongoose.connection.readyState !== 1) {
    const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/medislot';
    await mongoose.connect(uri);
  }

  const results = [];
  for (const item of DEMO_USERS) {
    const existing = await User.findOne({ email: item.email });
    if (existing) {
      results.push(existing);
      continue;
    }

    const passwordHash = await bcrypt.hash(item.passwordPlain, 10);
    const created = await User.create({
      name: item.name,
      email: item.email,
      password: passwordHash,
      phone: item.phone,
      role: item.role,
    });
    results.push(created);
  }

  if (disconnect) {
    await mongoose.disconnect();
  }

  return results;
}

if (require.main === module) {
  seedDemoUsers({ disconnect: true })
    .then((users) => {
      console.log(`Seeded/verified ${users.length} demo users.`);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Demo user seed failed:', err.message);
      process.exit(1);
    });
}

module.exports = { seedDemoUsers, DEMO_USERS };
