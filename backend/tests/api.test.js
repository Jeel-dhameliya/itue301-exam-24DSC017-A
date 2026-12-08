const { after, before, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { app } = require('../server');
const { getJwtSecret } = require('../middleware/authGuard');
const { seedDoctors } = require('../seeds/seedDoctors');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');

const TEST_MONGO_URI = 'mongodb://127.0.0.1:27017/medislot_test';

let server;
let baseUrl;
let availableDoctor;
let unavailableDoctor;

function todayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(now.getDate()).padStart(2, '0')}`;
}

describe('MediSlot Task 4 — MongoDB & Mongoose Integration', () => {
  before(async () => {
    await mongoose.connect(TEST_MONGO_URI);
    await Promise.all([
      User.deleteMany({}),
      Doctor.deleteMany({}),
      Appointment.deleteMany({}),
    ]);
    await Appointment.syncIndexes();

    // Verify idempotent seeding (running twice produces exactly 3 doctors)
    await seedDoctors();
    const doctors = await seedDoctors();
    assert.equal(doctors.length, 3);

    availableDoctor = doctors.find((d) => d.isAvailable);
    unavailableDoctor = doctors.find((d) => !d.isAvailable);

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    await new Promise((resolve) => server.close(resolve));
  });

  it('registers user with 10-digit phone, rejects invalid phone (400) and duplicate email (409), and logs in with 1h JWT', async () => {
    // Invalid 10-digit phone -> Mongoose ValidationError -> 400
    const badPhoneRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Bad Phone',
        email: 'badphone@medislot.clinic',
        password: 'password123',
        phone: '12345',
      }),
    });
    assert.equal(badPhoneRes.status, 400);

    // Valid registration (ignores client-supplied role: 'doctor')
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Alice Patient',
        email: 'alice@medislot.clinic',
        password: 'password123',
        phone: '9876543210',
        role: 'doctor',
      }),
    });
    const regBody = await regRes.json();
    assert.equal(regRes.status, 201);
    assert.equal(regBody.data.user.role, 'patient');
    assert.equal(regBody.data.user.password, undefined);

    // Duplicate email -> 11000 -> 409
    const dupRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Alice Again',
        email: 'alice@medislot.clinic',
        password: 'password123',
        phone: '9876543210',
      }),
    });
    assert.equal(dupRes.status, 409);

    // Login -> 200 + 1h JWT
    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'alice@medislot.clinic',
        password: 'password123',
      }),
    });
    const loginBody = await loginRes.json();
    assert.equal(loginRes.status, 200);
    assert.ok(loginBody.data.token);
    assert.equal(loginBody.data.user.password, undefined);

    const decoded = jwt.verify(loginBody.data.token, getJwtSecret());
    assert.equal(decoded.role, 'patient');
    assert.equal(decoded.exp - decoded.iat, 3600);
  });

  it('handles booking, unavailable doctor (400), double booking (409), cancellation, slot reuse, ownership (403), and status transitions', async () => {
    const aliceLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'alice@medislot.clinic',
        password: 'password123',
      }),
    });
    const aliceToken = (await aliceLogin.json()).data.token;

    // Register second patient
    await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Bob Patient',
        email: 'bob@medislot.clinic',
        password: 'password123',
        phone: '9123456789',
      }),
    });
    const bobLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'bob@medislot.clinic',
        password: 'password123',
      }),
    });
    const bobToken = (await bobLogin.json()).data.token;

    const doctorToken = jwt.sign(
      { id: new mongoose.Types.ObjectId().toString(), role: 'doctor' },
      getJwtSecret(),
      { expiresIn: '1h' }
    );

    // 1. Reject unavailable doctor -> 400
    const unavailRes = await fetch(`${baseUrl}/api/v1/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${aliceToken}`,
      },
      body: JSON.stringify({
        doctorId: unavailableDoctor._id.toString(),
        date: todayISO(),
        timeSlot: '09:00',
        visitType: 'in-person',
      }),
    });
    assert.equal(unavailRes.status, 400);

    // 2. Book valid video appointment -> 201 + server-calculated 80% fee
    const bookRes = await fetch(`${baseUrl}/api/v1/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${aliceToken}`,
      },
      body: JSON.stringify({
        doctorId: availableDoctor._id.toString(),
        date: todayISO(),
        timeSlot: '10:00',
        visitType: 'video',
        fee: 1, // Must be ignored by server
      }),
    });
    const bookBody = await bookRes.json();
    assert.equal(bookRes.status, 201);
    assert.match(bookBody.data.appointmentNo, /^MS\d+$/);
    assert.equal(
      bookBody.data.fee,
      Math.round(availableDoctor.consultationFee * 0.8)
    );
    const apptId = bookBody.data._id;

    // 3. Double booking same doctor/date/slot -> 409
    const doubleRes = await fetch(`${baseUrl}/api/v1/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${bobToken}`,
      },
      body: JSON.stringify({
        doctorId: availableDoctor._id.toString(),
        date: todayISO(),
        timeSlot: '10:00',
        visitType: 'in-person',
      }),
    });
    assert.equal(doubleRes.status, 409);

    // 4. Bob cannot cancel Alice's appointment -> 403
    const forbidCancel = await fetch(
      `${baseUrl}/api/v1/appointments/${apptId}/cancel`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${bobToken}` },
      }
    );
    assert.equal(forbidCancel.status, 403);

    // 5. Alice cancels -> 200, and Bob can now reuse that slot!
    const cancelRes = await fetch(
      `${baseUrl}/api/v1/appointments/${apptId}/cancel`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${aliceToken}` },
      }
    );
    assert.equal(cancelRes.status, 200);
    assert.equal((await cancelRes.json()).data.status, 'cancelled');

    // Re-cancelling non-booked appointment -> 400
    const recancelRes = await fetch(
      `${baseUrl}/api/v1/appointments/${apptId}/cancel`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${aliceToken}` },
      }
    );
    assert.equal(recancelRes.status, 400);

    // Slot reuse by Bob -> 201
    const reuseRes = await fetch(`${baseUrl}/api/v1/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${bobToken}`,
      },
      body: JSON.stringify({
        doctorId: availableDoctor._id.toString(),
        date: todayISO(),
        timeSlot: '10:00',
        visitType: 'in-person',
      }),
    });
    const reuseBody = await reuseRes.json();
    assert.equal(reuseRes.status, 201);
    const bobApptId = reuseBody.data._id;

    // 6. GET /api/v1/appointments/my populates doctor name & specialization
    const bobMyRes = await fetch(`${baseUrl}/api/v1/appointments/my`, {
      headers: { Authorization: `Bearer ${bobToken}` },
    });
    const bobMyBody = await bobMyRes.json();
    assert.equal(bobMyRes.status, 200);
    assert.equal(bobMyBody.data.length, 1);
    assert.equal(bobMyBody.data[0].doctorId.name, availableDoctor.name);
    assert.equal(
      bobMyBody.data[0].doctorId.specialization,
      availableDoctor.specialization
    );

    // 7. Status transitions: skipped (booked -> completed) rejected with 400
    const skipRes = await fetch(
      `${baseUrl}/api/v1/appointments/${bobApptId}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${doctorToken}`,
        },
        body: JSON.stringify({ status: 'completed' }),
      }
    );
    assert.equal(skipRes.status, 400);

    // Valid forward transitions: booked -> checked-in -> in-consultation -> completed
    for (const nextStatus of ['checked-in', 'in-consultation', 'completed']) {
      const okRes = await fetch(
        `${baseUrl}/api/v1/appointments/${bobApptId}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${doctorToken}`,
          },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      assert.equal(okRes.status, 200);
      assert.equal((await okRes.json()).data.status, nextStatus);
    }

    // Backward transition (completed -> booked) rejected with 400
    const backRes = await fetch(
      `${baseUrl}/api/v1/appointments/${bobApptId}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${doctorToken}`,
        },
        body: JSON.stringify({ status: 'booked' }),
      }
    );
    assert.equal(backRes.status, 400);

    // 8. CastError on malformed appointment id -> 400 without stack trace
    const castErrRes = await fetch(
      `${baseUrl}/api/v1/appointments/bad-id/cancel`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${bobToken}` },
      }
    );
    const castErrBody = await castErrRes.json();
    assert.equal(castErrRes.status, 400);
    assert.equal(castErrBody.stack, undefined);
  });
});
