import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AppointmentCard from './components/AppointmentCard';
import { AuthProvider } from './context/AuthContext';
import { AppointmentProvider } from './context/AppointmentContext';
import { AppRoutes } from './App';
import { TIME_SLOTS } from './data/mockDoctors';

function renderApp(initialPath = '/') {
  return render(
    <AuthProvider>
      <AppointmentProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <AppRoutes />
        </MemoryRouter>
      </AppointmentProvider>
    </AuthProvider>
  );
}

function seedAuth(role = 'patient') {
  localStorage.setItem(
    'medislot_auth',
    JSON.stringify({
      user: { name: 'Test User', email: 'test@medislot.clinic', role },
      token: 'jwt-test-token',
      role,
    })
  );
}

function mockJsonResponse(body, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  });
}

describe('MediSlot Tasks 1–5 & Auth Persistence', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Task 1 — AppointmentCard', () => {
    it('renders all details, formats date as DD/MM/YYYY, shows VIDEO tag only for video, and calls onCancel only when booked', () => {
      const onCancel = vi.fn();

      const { rerender } = render(
        <AppointmentCard
          appointmentNo="MS-1001"
          doctorName="Dr. Ananya Sharma"
          date="2026-12-08"
          timeSlot="09:30"
          visitType="video"
          status="booked"
          fee={400}
          onCancel={onCancel}
        />
      );

      expect(screen.getByText('#MS-1001')).toBeInTheDocument();
      expect(screen.getByText('Dr. Ananya Sharma')).toBeInTheDocument();
      expect(screen.getByText('08/12/2026')).toBeInTheDocument();
      expect(screen.getByText('09:30')).toBeInTheDocument();
      expect(screen.getByText('video')).toBeInTheDocument();
      expect(screen.getByText('₹400')).toBeInTheDocument();
      expect(screen.getByTestId('video-tag')).toHaveTextContent('VIDEO');
      expect(screen.getByTestId('status-pill')).toHaveClass(
        'status-pill--booked'
      );

      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(onCancel).toHaveBeenCalledWith('MS-1001');

      const statuses = [
        ['checked-in', 'status-pill--checked-in'],
        ['in-consultation', 'status-pill--in-consultation'],
        ['completed', 'status-pill--completed'],
        ['cancelled', 'status-pill--cancelled'],
      ];

      for (const [status, expectedClass] of statuses) {
        rerender(
          <AppointmentCard
            appointmentNo="MS-1001"
            doctorName="Dr. Ananya Sharma"
            date="2026-12-08"
            timeSlot="09:30"
            visitType="in-person"
            status={status}
            fee={500}
            onCancel={onCancel}
          />
        );

        expect(screen.queryByTestId('video-tag')).not.toBeInTheDocument();
        expect(screen.getByTestId('status-pill')).toHaveClass(expectedClass);
        expect(
          screen.queryByRole('button', { name: 'Cancel' })
        ).not.toBeInTheDocument();
      }
    });
  });

  describe('Auth Persistence, Routing, and ProtectedRoute', () => {
    it('redirects unauthenticated users from /book, /my-appointments, and /doctor to /', () => {
      for (const route of ['/book', '/my-appointments', '/doctor']) {
        const { unmount } = renderApp(route);
        expect(
          screen.getByRole('heading', { name: /sign in to your account/i })
        ).toBeInTheDocument();
        unmount();
      }
    });

    it('redirects authenticated patient from /doctor to /my-appointments', async () => {
      vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
        mockJsonResponse({ data: [] })
      );

      seedAuth('patient');
      renderApp('/doctor');

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: /my appointments/i })
        ).toBeInTheDocument();
      });
    });

    it('logs in patient via POST /api/v1/auth/login, persists JWT across navigation and refresh', async () => {
      vi.spyOn(globalThis, 'fetch').mockImplementation((url, options) => {
        if (url.endsWith('/auth/login') && options.method === 'POST') {
          return mockJsonResponse({
            success: true,
            data: {
              token: 'real-jwt-patient',
              user: {
                id: 'u1',
                name: 'Patient Demo',
                email: 'patient@medislot.clinic',
                role: 'patient',
              },
            },
          });
        }
        if (url.endsWith('/doctors')) {
          return mockJsonResponse({
            success: true,
            data: [
              {
                _id: '65f000000000000000000001',
                name: 'Dr. Ananya Sharma',
                specialization: 'General Physician',
                consultationFee: 500,
                isAvailable: true,
              },
            ],
          });
        }
        if (url.endsWith('/appointments/my')) {
          return mockJsonResponse({ success: true, data: [] });
        }
        return mockJsonResponse({ message: 'Not found' }, 404);
      });

      const { unmount } = renderApp('/');

      fireEvent.click(
        screen.getByRole('button', { name: 'Fill Patient Demo' })
      );
      fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: /book an appointment/i })
        ).toBeInTheDocument();
      });

      // Navigate to My Appointments without being redirected to Login
      fireEvent.click(screen.getByRole('link', { name: 'My Appointments' }));
      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: /my appointments/i })
        ).toBeInTheDocument();
      });
      expect(JSON.parse(localStorage.getItem('medislot_auth')).token).toBe(
        'real-jwt-patient'
      );

      // Simulate browser refresh on /book
      unmount();
      renderApp('/book');
      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: /book an appointment/i })
        ).toBeInTheDocument();
      });
    });

    it('logs in doctor via POST /api/v1/auth/login, persists across refresh, and clears on logout', async () => {
      vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
        if (url.endsWith('/auth/login')) {
          return mockJsonResponse({
            success: true,
            data: {
              token: 'real-jwt-doctor',
              user: {
                id: 'd1',
                name: 'Doctor Demo',
                email: 'doctor@medislot.clinic',
                role: 'doctor',
              },
            },
          });
        }
        return mockJsonResponse({ data: [] });
      });

      const { unmount } = renderApp('/');

      fireEvent.click(
        screen.getByRole('button', { name: 'Fill Doctor Demo' })
      );
      fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: 'Doctor Panel' })
        ).toBeInTheDocument();
      });

      // Simulate browser refresh on /doctor
      unmount();
      renderApp('/doctor');
      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: 'Doctor Panel' })
        ).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Logout' }));
      expect(
        screen.getByRole('heading', { name: /sign in to your account/i })
      ).toBeInTheDocument();
      expect(localStorage.getItem('medislot_auth')).toBeNull();
    });
  });

  describe('Task 2 — MyAppointmentsPage API, Filters, 401 vs 403, and Cancel', () => {
    it('fetches GET /api/v1/appointments/my with Bearer token, filters without refetch, and cancels without refetch', async () => {
      seedAuth('patient');

      const sampleAppointments = [
        {
          _id: 'appt-1',
          appointmentNo: 'MS-2001',
          doctorName: 'Dr. Ananya Sharma',
          date: '2026-12-10',
          timeSlot: '09:00',
          visitType: 'video',
          status: 'booked',
          fee: 400,
        },
        {
          _id: 'appt-2',
          appointmentNo: 'MS-2002',
          doctorName: 'Dr. Rohan Mehta',
          date: '2026-12-11',
          timeSlot: '10:30',
          visitType: 'in-person',
          status: 'completed',
          fee: 800,
        },
      ];

      const fetchSpy = vi
        .spyOn(globalThis, 'fetch')
        .mockImplementation((url, options) => {
          if (url.endsWith('/appointments/my') && options.method === 'GET') {
            return mockJsonResponse({ data: sampleAppointments });
          }
          if (
            url.endsWith('/appointments/appt-1/cancel') &&
            options.method === 'PATCH'
          ) {
            return mockJsonResponse({
              data: { ...sampleAppointments[0], status: 'cancelled' },
            });
          }
          return mockJsonResponse({ message: 'Not found' }, 404);
        });

      renderApp('/my-appointments');

      await waitFor(() => {
        expect(screen.getByText('#MS-2001')).toBeInTheDocument();
        expect(screen.getByText('#MS-2002')).toBeInTheDocument();
      });

      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(fetchSpy.mock.calls[0][1].headers.Authorization).toBe(
        'Bearer jwt-test-token'
      );

      fireEvent.change(screen.getByLabelText('Status'), {
        target: { value: 'booked' },
      });
      fireEvent.change(screen.getByLabelText('Visit Type'), {
        target: { value: 'video' },
      });
      expect(screen.getByText('#MS-2001')).toBeInTheDocument();
      expect(screen.queryByText('#MS-2002')).not.toBeInTheDocument();
      expect(fetchSpy).toHaveBeenCalledTimes(1);

      fireEvent.change(screen.getByLabelText('Status'), {
        target: { value: 'all' },
      });
      fireEvent.change(screen.getByLabelText('Visit Type'), {
        target: { value: 'all' },
      });

      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledTimes(2);
      });
      expect(
        screen.queryByRole('button', { name: 'Cancel' })
      ).not.toBeInTheDocument();
    });

    it('logs out and redirects to / on 401, but keeps user logged in on 403/500 errors', async () => {
      seedAuth('patient');
      vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
        mockJsonResponse({ message: 'Forbidden' }, 403)
      );

      const { unmount } = renderApp('/my-appointments');
      await waitFor(() => {
        expect(
          screen.getByText('Unable to load your appointments. Please try again.')
        ).toBeInTheDocument();
      });
      // Must NOT log out on 403
      expect(localStorage.getItem('medislot_auth')).not.toBeNull();
      unmount();

      // 401 DOES log out and redirect to /
      vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
        mockJsonResponse({ message: 'Unauthorized' }, 401)
      );
      renderApp('/my-appointments');
      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: /sign in to your account/i })
        ).toBeInTheDocument();
      });
      expect(localStorage.getItem('medislot_auth')).toBeNull();
    });
  });

  describe('Task 2 — BookAppointmentPage API, Loading State, and Video Fee', () => {
    it('renders exact slots, computes 80% rounded video fee, submits POST /api/v1/appointments with loading state, and shows appointmentNo', async () => {
      seedAuth('patient');

      let resolveBook;
      const fetchSpy = vi
        .spyOn(globalThis, 'fetch')
        .mockImplementation((url) => {
          if (url.endsWith('/doctors')) {
            return mockJsonResponse({
              data: [
                {
                  _id: 'doc-4',
                  name: 'Dr. Vikram Patel',
                  specialization: 'Orthopedic Surgeon',
                  consultationFee: 749,
                  isAvailable: true,
                },
              ],
            });
          }
          return new Promise((resolve) => {
            resolveBook = resolve;
          });
        });

      renderApp('/book');

      await waitFor(() => {
        expect(screen.getByTestId('payable-fee')).toHaveTextContent('₹749');
      });

      const slotSelect = screen.getByLabelText('Time Slot');
      expect(Array.from(slotSelect.options).map((o) => o.value)).toEqual(
        TIME_SLOTS
      );

      fireEvent.click(
        screen.getByRole('radio', { name: /video consultation/i })
      );
      expect(screen.getByTestId('payable-fee')).toHaveTextContent('₹599');

      fireEvent.change(slotSelect, { target: { value: '11:30' } });
      fireEvent.click(screen.getByRole('button', { name: 'Confirm Booking' }));

      const loadingBtn = screen.getByRole('button', { name: 'Booking...' });
      expect(loadingBtn).toBeDisabled();

      fireEvent.click(loadingBtn);
      expect(
        fetchSpy.mock.calls.filter(([u]) => u.endsWith('/appointments')).length
      ).toBe(1);

      resolveBook({
        ok: true,
        status: 201,
        json: () =>
          Promise.resolve({
            data: {
              appointmentNo: 'MS-3005',
              doctorName: 'Dr. Vikram Patel',
              fee: 599,
            },
          }),
      });

      await waitFor(() => {
        expect(screen.getByText('#MS-3005')).toBeInTheDocument();
      });
    });

    it('displays server error message without logging out when POST /api/v1/appointments returns 409', async () => {
      seedAuth('patient');
      vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
        if (url.endsWith('/doctors')) {
          return mockJsonResponse({ data: [] });
        }
        return mockJsonResponse(
          { message: 'Selected time slot is already booked.' },
          409
        );
      });

      renderApp('/book');
      fireEvent.click(screen.getByRole('button', { name: 'Confirm Booking' }));

      await waitFor(() => {
        expect(
          screen.getByText('Selected time slot is already booked.')
        ).toBeInTheDocument();
      });
      expect(localStorage.getItem('medislot_auth')).not.toBeNull();
    });
  });
});
