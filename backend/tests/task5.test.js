const { after, before, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { app } = require('../server');
const { getJwtSecret } = require('../middleware/authGuard');
const { seedDoctors } = require('../seeds/seedDoctors');
const {
  doctorCache,
  DOCTOR_CACHE_KEY,
  DOCTOR_CACHE_TTL_SECONDS,
  invalidateDoctorCache,
  getDoctorCacheTtl,
} = require('../utils/doctorCache');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');

const TEST_MONGO_URI = 'mongodb://127.0.0.1:27017/medislot_task5_test';

let server;
let baseUrl;
let availableDoctor;

function todayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(now.getDate()).padStart(2, '0')}`;
}

describe('MediSlot Task 5 — Caching & Event-Driven Architecture', () => {
  before(async () => {
    invalidateDoctorCache();
    await mongoose.connect(TEST_MONGO_URI);
    await Promise.all([
      User.deleteMany({}),
      Doctor.deleteMany({}),
      Appointment.deleteMany({}),
    ]);
    await Appointment.syncIndexes();

    const doctors = await seedDoctors();
    availableDoctor = doctors.find((d) => d.isAvailable);

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    invalidateDoctorCache();
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    await new Promise((resolve) => server.close(resolve));
  });

  it('caches GET /api/v1/doctors for 60s, sets X-Cache MISS/HIT, and invalidates on doctor PATCH', async () => {
    invalidateDoctorCache();
    assert.equal(DOCTOR_CACHE_TTL_SECONDS, 60);
    assert.equal(doctorCache.options.stdTTL, 60);

    // 1. First request -> MISS
    const missRes = await fetch(`${baseUrl}/api/v1/doctors`);
    const missBody = await missRes.json();
    assert.equal(missRes.status, 200);
    assert.equal(missRes.headers.get('x-cache'), 'MISS');
    assert.equal(missBody.success, true);
    assert.equal(missBody.data.length, 3);

    const ttlMs = getDoctorCacheTtl();
    const remainingSeconds = (ttlMs - Date.now()) / 1000;
    assert.ok(remainingSeconds > 55 && remainingSeconds <= 60);

    // 2. Second request -> HIT
    const hitRes = await fetch(`${baseUrl}/api/v1/doctors`);
    const hitBody = await hitRes.json();
    assert.equal(hitRes.status, 200);
    assert.equal(hitRes.headers.get('x-cache'), 'HIT');
    assert.deepEqual(hitBody, missBody);

    // 3. Doctor updates availability -> invalidates cache -> next GET is MISS
    const doctorToken = jwt.sign(
      { id: new mongoose.Types.ObjectId().toString(), role: 'doctor' },
      getJwtSecret(),
      { expiresIn: '1h' }
    );
    const patchRes = await fetch(
      `${baseUrl}/api/v1/doctors/${availableDoctor._id.toString()}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${doctorToken}`,
        },
        body: JSON.stringify({ isAvailable: false }),
      }
    );
    assert.equal(patchRes.status, 200);
    assert.equal(doctorCache.has(DOCTOR_CACHE_KEY), false);

    const afterPatchRes = await fetch(`${baseUrl}/api/v1/doctors`);
    assert.equal(afterPatchRes.headers.get('x-cache'), 'MISS');

    // Restore doctor availability for booking test
    await fetch(
      `${baseUrl}/api/v1/doctors/${availableDoctor._id.toString()}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${doctorToken}`,
        },
        body: JSON.stringify({ isAvailable: true }),
      }
    );
  });

  it('measures 3 MISS and 3 HIT response times for GET /api/v1/doctors', async () => {
    const missTimes = [];
    const hitTimes = [];

    for (let i = 0; i < 3; i += 1) {
      invalidateDoctorCache();
      const t0 = performance.now();
      const res = await fetch(`${baseUrl}/api/v1/doctors`);
      await res.json();
      const elapsed = Number((performance.now() - t0).toFixed(2));
      assert.equal(res.headers.get('x-cache'), 'MISS');
      missTimes.push(elapsed);
    }

    for (let i = 0; i < 3; i += 1) {
      const t0 = performance.now();
      const res = await fetch(`${baseUrl}/api/v1/doctors`);
      await res.json();
      const elapsed = Number((performance.now() - t0).toFixed(2));
      assert.equal(res.headers.get('x-cache'), 'HIT');
      hitTimes.push(elapsed);
    }

    const avgMiss = Number(
      (missTimes.reduce((a, b) => a + b, 0) / missTimes.length).toFixed(2)
    );
    const avgHit = Number(
      (hitTimes.reduce((a, b) => a + b, 0) / hitTimes.length).toFixed(2)
    );

    console.log(
      `CACHE_BENCHMARK MISS=${JSON.stringify(missTimes)} avg=${avgMiss}ms | HIT=${JSON.stringify(hitTimes)} avg=${avgHit}ms`
    );

    assert.equal(missTimes.length, 3);
    assert.equal(hitTimes.length, 3);
  });

  it('emits appointment-booked without delaying 201 response and logs [REMINDER] start and done asynchronously', async () => {
    const patientToken = jwt.sign(
      { id: new mongoose.Types.ObjectId().toString(), role: 'patient' },
      getJwtSecret(),
      { expiresIn: '1h' }
    );

    const logs = [];
    const originalLog = console.log;
    console.log = (msg) => logs.push(String(msg));

    let responseMs = 0;
    try {
      const t0 = performance.now();
      const res = await fetch(`${baseUrl}/api/v1/appointments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${patientToken}`,
        },
        body: JSON.stringify({
          doctorId: availableDoctor._id.toString(),
          date: todayISO(),
          timeSlot: '12:00',
          visitType: 'video',
        }),
      });
      responseMs = performance.now() - t0;
      const body = await res.json();
      assert.equal(res.status, 201);
      assert.ok(body.data.appointmentNo);

      // Must return 201 immediately without waiting 2000ms for reminder
      assert.ok(
        responseMs < 1000,
        `Expected non-blocking 201 (<1000ms), took ${responseMs}ms`
      );

      // [REMINDER] start should already be logged; [REMINDER] done should not yet be logged
      assert.ok(logs.some((l) => l.includes('[REMINDER] start')));
      assert.equal(
        logs.some((l) => l.includes('[REMINDER] done')),
        false
      );

      // Wait ~2.1s for asynchronous reminder completion
      await new Promise((resolve) => setTimeout(resolve, 2150));
      assert.ok(logs.some((l) => l.includes('[REMINDER] done')));
    } finally {
      console.log = originalLog;
    }
  });
});
