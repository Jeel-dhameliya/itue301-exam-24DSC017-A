# MediSlot — Clinic Appointment Booking System

## Lazy Loading & Bundle Size Comparison

`DoctorPanel` (`/doctor`) is code-split using `React.lazy()` and wrapped in `<Suspense>` inside `frontend/src/App.jsx`. Because `DoctorPanel` is restricted to users with the `doctor` role, splitting it into its own chunk prevents patients from downloading doctor-only code on initial load.

### Measured Production Build (`npm run build`)

| Build Mode | Main JS Bundle | `DoctorPanel` Chunk | CSS Bundle |
| --- | --- | --- | --- |
| **Without Lazy Loading** (static import) | `184.11 kB` (`59.00 kB` gzip) | `0 kB` (bundled into main JS) | `8.47 kB` (`2.25 kB` gzip) |
| **With `React.lazy()` + `Suspense`** | `183.18 kB` (`59.15 kB` gzip) | `2.11 kB` (`0.77 kB` gzip) | `8.47 kB` (`2.25 kB` gzip) |

### How Lazy Loading Works Here
- On `/`, `/book`, and `/my-appointments`, the browser downloads only the main JS bundle (`183.18 kB`).
- When a `doctor` user navigates to `/doctor`, React dynamically imports `DoctorPanel`, triggering a network request for `DoctorPanel-*.js` (`2.11 kB`) while displaying the `<Suspense>` fallback (`Loading Doctor Panel...`).
