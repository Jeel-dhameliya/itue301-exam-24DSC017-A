const { after, before, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { app } = require('../server');
const { getJwtSecret } = require('../middleware/authGuard');
const { tempDoctors } = require('../data/tempStore');

let server;
let baseUrl;

function todayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(now.getDate()).padStart(2, '0')}`;
}

describe('MediSlot Task 3 Backend API (temporary in-memory store)', () => {
  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('logs requests in [METHOD] [PATH] [STATUS] [RESPONSE-TIME ms] format and serves /api/health', async () => {
    const logs = [];
    const originalLog = console.log;
    console.log = (msg) => logs.push(msg);

    try {
      const res = await fetch(`${baseUrl}/api/health`);
      const body = await res.json();
      assert.equal(res.status, 200);
      assert.equal(body.success, true);
    } finally {
      console.log = originalLog;
    }

    assert.ok(
      logs.some((line) =>
        /^\[GET\] \[\/api\/health\] \[200\] \[\d+ ms\]$/.test(line)
      ),
      `Expected formatted request log, got: ${JSON.stringify(logs)}`
    );
  });

  it('registers patient (ignoring client role), prevents duplicate email, and logs in with 1h JWT without passwordHash', async () => {
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Alice',
        email: 'alice@medislot.clinic',
        password: 'password123',
        role: 'doctor',
      }),
    });
    const regBody = await regRes.json();
    assert.equal(regRes.status, 201);
    assert.equal(regBody.success, true);
    assert.equal(regBody.data.user.role, 'patient');
    assert.equal(regBody.data.user.passwordHash, undefined);

    const dupRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Alice',
        email: 'alice@medislot.clinic',
        password: 'password123',
      }),
    });
    assert.equal(dupRes.status, 409);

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
    assert.equal(loginBody.data.user.passwordHash, undefined);

    const decoded = jwt.verify(loginBody.data.token, getJwtSecret());
    assert.equal(decoded.role, 'patient');
    assert.equal(decoded.exp - decoded.iat, 3600);
  });

  it('returns 401 for missing or invalid tokens and enforces role restrictions (403)', async () => {
    const noTokenRes = await fetch(`${baseUrl}/api/v1/appointments/my`);
    assert.equal(noTokenRes.status, 401);

    const badTokenRes = await fetch(`${baseUrl}/api/v1/appointments/my`, {
      headers: { Authorization: 'Bearer invalid.jwt.token' },
    });
    assert.equal(badTokenRes.status, 401);

    const patientToken = jwt.sign(
      { id: '65f000000000000000000099', role: 'patient' },
      getJwtSecret(),
      { expiresIn: '1h' }
    );
    const doctorToken = jwt.sign(
      { id: '65f000000000000000000088', role: 'doctor' },
      getJwtSecret(),
      { expiresIn: '1h' }
    );

    // Patient cannot PATCH doctor availability
    const patchDocRes = await fetch(
      `${baseUrl}/api/v1/doctors/${tempDoctors[0]._id}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${patientToken}`,
        },
        body: JSON.stringify({ isAvailable: false }),
      }
    );
    assert.equal(patchDocRes.status, 403);

    // Doctor can PATCH doctor availability
    const docPatchOk = await fetch(
      `${baseUrl}/api/v1/doctors/${tempDoctors[0]._id}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${doctorToken}`,
        },
        body: JSON.stringify({ isAvailable: true }),
      }
    );
    assert.equal(docPatchOk.status, 200);
  });

  it('validates appointment input (400), books, lists, enforces owner-only cancel (403), and updates status as doctor', async () => {
    const patient1Token = jwt.sign(
      { id: '65f000000000000000000101', role: 'patient' },
      getJwtSecret(),
      { expiresIn: '1h' }
    );
    const patient2Token = jwt.sign(
      { id: '65f000000000000000000102', role: 'patient' },
      getJwtSecret(),
      { expiresIn: '1h' }
    );
    const doctorToken = jwt.sign(
      { id: '65f000000000000000000201', role: 'doctor' },
      getJwtSecret(),
      { expiresIn: '1h' }
    );

    // Public GET /api/v1/doctors
    const docsRes = await fetch(`${baseUrl}/api/v1/doctors`);
    assert.equal(docsRes.status, 200);

    // Invalid ObjectId -> 400
    const badIdRes = await fetch(`${baseUrl}/api/v1/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${patient1Token}`,
      },
      body: JSON.stringify({
        doctorId: 'not-an-object-id',
        date: todayISO(),
        timeSlot: '09:00',
        visitType: 'video',
      }),
    });
    assert.equal(badIdRes.status, 400);

    // Past date -> 400
    const pastDateRes = await fetch(`${baseUrl}/api/v1/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${patient1Token}`,
      },
      body: JSON.stringify({
        doctorId: tempDoctors[0]._id,
        date: '2020-01-01',
        timeSlot: '09:00',
        visitType: 'video',
      }),
    });
    assert.equal(pastDateRes.status, 400);

    // Invalid slot -> 400
    const badSlotRes = await fetch(`${baseUrl}/api/v1/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${patient1Token}`,
      },
      body: JSON.stringify({
        doctorId: tempDoctors[0]._id,
        date: todayISO(),
        timeSlot: '15:00',
        visitType: 'video',
      }),
    });
    assert.equal(badSlotRes.status, 400);

    // Valid booking -> 201
    const bookRes = await fetch(`${baseUrl}/api/v1/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${patient1Token}`,
      },
      body: JSON.stringify({
        doctorId: tempDoctors[0]._id,
        date: todayISO(),
        timeSlot: '09:30',
        visitType: 'video',
      }),
    });
    const bookBody = await bookRes.json();
    assert.equal(bookRes.status, 201);
    assert.equal(bookBody.data.fee, 400); // 80% of 500
    const apptId = bookBody.data._id;

    // GET /api/v1/appointments/my -> 200
    const myRes = await fetch(`${baseUrl}/api/v1/appointments/my`, {
      headers: { Authorization: `Bearer ${patient1Token}` },
    });
    const myBody = await myRes.json();
    assert.equal(myRes.status, 200);
    assert.equal(myBody.data.length, 1);

    // Another patient tries to cancel -> 403
    const otherCancelRes = await fetch(
      `${baseUrl}/api/v1/appointments/${apptId}/cancel`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${patient2Token}` },
      }
    );
    assert.equal(otherCancelRes.status, 403);

    // Doctor updates status -> 200
    const statusRes = await fetch(
      `${baseUrl}/api/v1/appointments/${apptId}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${doctorToken}`,
        },
        body: JSON.stringify({ status: 'checked-in' }),
      }
    );
    const statusBody = await statusRes.json();
    assert.equal(statusRes.status, 200);
    assert.equal(statusBody.data.status, 'checked-in');

    // Unknown route -> 404 without stack trace
    const notFoundRes = await fetch(`${baseUrl}/api/v1/unknown-route`);
    const notFoundBody = await notFoundRes.json();
    assert.equal(notFoundRes.status, 404);
    assert.equal(notFoundBody.success, false);
    assert.equal(notFoundBody.stack, undefined);
  });
});
