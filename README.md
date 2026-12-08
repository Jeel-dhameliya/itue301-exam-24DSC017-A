# MediSlot — Clinic Appointment Booking System

## Local Setup & Startup Instructions

### Prerequisites
- Node.js & npm
- **Local MongoDB** running at `mongodb://127.0.0.1:27017/medislot` (MongoDB must be started locally before running the backend or seed scripts).
- **Port Note (macOS):** macOS ControlCenter may occupy port `5000`, so this project runs the backend on port **`5001`**.

### Local Configuration
- Backend `PORT=5001`
- `MONGO_URI=mongodb://127.0.0.1:27017/medislot`
- Frontend `VITE_API_URL=http://localhost:5001/api/v1`
- `CLIENT_URL=http://localhost:5173`

### Backend Startup
```bash
cd backend
npm install
cp .env.example .env
npm run seed          # Seeds 3 sample doctors (idempotent)
node seeds/seedDemoUsers.js  # Seeds demo patient and doctor accounts
npm start
```

### Frontend Startup
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

### Demo Accounts (Seeded Roles)
- **Patient Account:** `patient@medislot.clinic` — Role: `patient` (can access `/book` and `/my-appointments`)
- **Doctor Account:** `doctor@medislot.clinic` — Role: `doctor` (can access `/doctor` Doctor Panel, `/book`, and `/my-appointments`)

---

## Lazy Loading & Bundle Size Comparison (Task 2)

`DoctorPanel` (`/doctor`) is code-split using `React.lazy()` and wrapped in `<Suspense>` inside `frontend/src/App.jsx`. Because `DoctorPanel` is restricted to users with the `doctor` role, splitting it into its own chunk prevents patients from downloading doctor-only code on initial load.

### Measured Production Build (`npm run build`)

| Build Mode | Main JS Bundle | `DoctorPanel` Chunk | CSS Bundle |
| --- | --- | --- | --- |
| **Without Lazy Loading** (static import) | `184.11 kB` (`59.00 kB` gzip) | `0 kB` (bundled into main JS) | `8.47 kB` (`2.25 kB` gzip) |
| **With `React.lazy()` + `Suspense`** | `183.18 kB` (`59.15 kB` gzip) | `2.11 kB` (`0.77 kB` gzip) | `8.47 kB` (`2.25 kB` gzip) |

### How Lazy Loading Works Here
- On `/`, `/book`, and `/my-appointments`, the browser downloads only the main JS bundle (`183.18 kB`).
- When a `doctor` user navigates to `/doctor`, React dynamically imports `DoctorPanel`, triggering a network request for `DoctorPanel-*.js` (`2.11 kB`) while displaying the `<Suspense>` fallback (`Loading Doctor Panel...`).

---

## Backend Setup & REST API (Task 3)

### Installation & Startup
```bash
cd backend
npm install
cp .env.example .env
npm run seed   # Seeds 3 sample doctors (idempotent)
npm start
```

### Database Setup (MongoDB & Mongoose — Task 4)
- Ensure MongoDB is running locally (`mongodb://127.0.0.1:27017/medislot`) or set `MONGO_URI` in `backend/.env`.
- Run `npm run seed` inside `/backend` to insert the 3 sample doctors safely (safe to run multiple times without creating duplicates).
- Mongoose schemas (`User`, `Doctor`, `Appointment`) include timestamps, validation rules, and indexes (`{ doctorId: 1, date: 1, timeSlot: 1 }` partial unique index and `{ patientId: 1, date: -1 }`).

### Example Error Response (`400` / `409`)
```json
{
  "success": false,
  "message": "Selected time slot is already booked"
}
```

### Required Environment Variables
- **Backend (`backend/.env`):**
  - `PORT` — Express server port (`5001` on macOS to avoid ControlCenter on `5000`)
  - `MONGO_URI` — MongoDB connection string (`mongodb://127.0.0.1:27017/medislot`)
  - `JWT_SECRET` — Secret key used to sign and verify 1-hour JWTs (keep private in `.env`)
  - `CLIENT_URL` — Allowed CORS origin for the frontend (`http://localhost:5173`)
- **Frontend (`frontend/.env`):**
  - `VITE_API_URL` — Backend API base URL (`http://localhost:5001/api/v1`)

### REST Endpoints

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Public | Register a patient account (ignores client-supplied role) |
| `POST` | `/api/v1/auth/login` | Public | Authenticate user and return 1-hour Bearer JWT |
| `GET` | `/api/v1/doctors` | Public | List clinic doctors and availability |
| `PATCH` | `/api/v1/doctors/:id` | Doctor (`doctor`) | Update doctor availability/slots |
| `POST` | `/api/v1/appointments` | Patient (`patient`) | Book a validated clinic appointment |
| `GET` | `/api/v1/appointments/my` | Patient (`patient`) | Fetch appointments for the logged-in patient |
| `PATCH` | `/api/v1/appointments/:id/cancel` | Patient (owner only) | Cancel own booked appointment |
| `PATCH` | `/api/v1/appointments/:id/status` | Doctor (`doctor`) | Update appointment consultation status |

### Authentication & Authorization
- Protected routes use `authGuard` (`Authorization: Bearer <token>`) to verify the JWT and attach `req.user = { id, role }`.
- Role-restricted routes use `authorize(...roles)` to return `403 Forbidden` when the authenticated user's role is not permitted.

### HTTP Status Codes
- `200` OK — Successful GET / PATCH / login
- `201` Created — Successful registration / appointment booking
- `400` Bad Request — Missing or invalid input (`validateAppointment`)
- `401` Unauthorized — Missing, invalid, or expired JWT / bad credentials
- `403` Forbidden — Insufficient role permissions or cancelling another patient's appointment
- `404` Not Found — Unknown route or missing resource
- `409` Conflict — Duplicate email or already-booked time slot
- `500` Internal Server Error — Unhandled server error (no stack trace exposed)

### Richardson Maturity Model
**Level 2 (Resources + HTTP Verbs + Standard Status Codes)**
The API exposes distinct resource-oriented URIs (`/api/v1/doctors`, `/api/v1/appointments`) and uses specific HTTP methods (`GET`, `POST`, `PATCH`) paired with semantic HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`). It does not yet include HATEOAS hypermedia links required for Level 3.

---

## Caching & Event-Driven Architecture (Task 5)

### `GET /api/v1/doctors` Cache Performance (Measured)
`GET /api/v1/doctors` caches the doctor list in memory for **60 seconds** using `node-cache`, returning `X-Cache: MISS` on MongoDB reads, `X-Cache: HIT` on cached reads, and invalidating the cache on `PATCH /api/v1/doctors/:id`.

| Request # | Cache `MISS` (ms) | Cache `HIT` (ms) |
| --- | --- | --- |
| Run 1 | `1.02 ms` | `0.47 ms` |
| Run 2 | `0.91 ms` | `0.50 ms` |
| Run 3 | `0.97 ms` | `0.35 ms` |
| **Average** | **`0.97 ms`** | **`0.44 ms`** |

### Scaling to 3 Backend Instances Behind a Load Balancer
In-memory `node-cache` and Node's in-process `EventEmitter` are local to each Node.js process, so if three backend instances run behind a load balancer, a cache invalidation on instance A will not clear stale caches on instances B and C, and an `appointment-booked` event emitted on instance A cannot be handled by workers on other instances. Replacing `node-cache` with a shared **Redis** cache gives all instances a single consistent cache state, while replacing `EventEmitter` with a durable **message queue** (such as BullMQ/Redis or RabbitMQ) distributes asynchronous reminder jobs reliably across workers even if an instance restarts. Meanwhile, MongoDB's partial unique index on `{ doctorId: 1, date: 1, timeSlot: 1 }` enforces atomic slot uniqueness at the database layer, preventing double booking even when concurrent requests hit different backend instances.
