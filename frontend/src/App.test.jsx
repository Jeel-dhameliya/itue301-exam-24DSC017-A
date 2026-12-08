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
      user: { name: 'Test User', email: 'test@medislot.clinic' },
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

describe('MediSlot Tasks 1 & 2', () => {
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

  describe('Task 1 — Routing, AuthContext, and ProtectedRoute', () => {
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
        mockJsonResponse({ appointments: [] })
      );

      seedAuth('patient');
      renderApp('/doctor');

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: /my appointments/i })
        ).toBeInTheDocument();
      });
    });

    it('allows doctor role to access lazy-loaded DoctorPanel and supports logout', async () => {
      renderApp('/');

      fireEvent.click(
        screen.getByRole('button', { name: 'Fill Doctor Demo' })
      );
      fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: 'Doctor Panel' })
        ).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Logout' }));
      expect(
        screen.getByRole('heading', { name: /sign in to your account/i })
      ).toBeInTheDocument();
    });
  });

  describe('Task 2 — MyAppointmentsPage API, Filters, 401, and Cancel', () => {
    it('fetches GET /api/v1/appointments/my with Bearer token, filters by status & visitType without refetch, and cancels without refetch', async () => {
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
            return mockJsonResponse({ appointments: sampleAppointments });
          }
          if (
            url.endsWith('/appointments/appt-1/cancel') &&
            options.method === 'PATCH'
          ) {
            return mockJsonResponse({
              appointment: { ...sampleAppointments[0], status: 'cancelled' },
            });
          }
          return mockJsonResponse({ message: 'Not found' }, 404);
        });

      renderApp('/my-appointments');

      expect(
        screen.getByText('Loading your appointments...')
      ).toBeInTheDocument();

      await waitFor(() => {
        expect(screen.getByText('#MS-2001')).toBeInTheDocument();
        expect(screen.getByText('#MS-2002')).toBeInTheDocument();
      });

      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(fetchSpy.mock.calls[0][1].headers.Authorization).toBe(
        'Bearer jwt-test-token'
      );

      // Combined filters: status=booked + visitType=video (no new API call)
      fireEvent.change(screen.getByLabelText('Status'), {
        target: { value: 'booked' },
      });
      fireEvent.change(screen.getByLabelText('Visit Type'), {
        target: { value: 'video' },
      });
      expect(screen.getByText('#MS-2001')).toBeInTheDocument();
      expect(screen.queryByText('#MS-2002')).not.toBeInTheDocument();
      expect(fetchSpy).toHaveBeenCalledTimes(1);

      // Reset filters and cancel #MS-2001 -> updates state without refetching list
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
      expect(fetchSpy.mock.calls[1][0]).toContain('/appointments/appt-1/cancel');
      expect(fetchSpy.mock.calls[1][1].method).toBe('PATCH');
      expect(
        screen.queryByRole('button', { name: 'Cancel' })
      ).not.toBeInTheDocument();
    });

    it('shows exact error message when GET /api/v1/appointments/my fails', async () => {
      seedAuth('patient');
      vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
        mockJsonResponse({ message: 'Server error' }, 500)
      );

      renderApp('/my-appointments');

      await waitFor(() => {
        expect(
          screen.getByText('Unable to load your appointments. Please try again.')
        ).toBeInTheDocument();
      });
    });

    it('logs out and redirects to / on 401 response', async () => {
      seedAuth('patient');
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

    it('shows useful error if PATCH cancel fails', async () => {
      seedAuth('patient');
      vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
        if (url.endsWith('/appointments/my')) {
          return mockJsonResponse({
            appointments: [
              {
                _id: 'appt-1',
                appointmentNo: 'MS-2001',
                doctorName: 'Dr. Ananya Sharma',
                date: '2026-12-10',
                timeSlot: '09:00',
                visitType: 'in-person',
                status: 'booked',
                fee: 500,
              },
            ],
          });
        }
        return mockJsonResponse(
          { message: 'Cannot cancel past appointments.' },
          400
        );
      });

      renderApp('/my-appointments');

      await waitFor(() => {
        expect(screen.getByText('#MS-2001')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

      await waitFor(() => {
        expect(
          screen.getByText('Cannot cancel past appointments.')
        ).toBeInTheDocument();
      });
    });
  });

  describe('Task 2 — BookAppointmentPage API, Loading State, and Video Fee', () => {
    it('renders exact slots, computes 80% rounded video fee, submits POST /api/v1/appointments with loading state, and shows appointmentNo', async () => {
      seedAuth('patient');

      let resolveFetch;
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveFetch = resolve;
          })
      );

      renderApp('/book');

      const slotSelect = screen.getByLabelText('Time Slot');
      expect(Array.from(slotSelect.options).map((o) => o.value)).toEqual(
        TIME_SLOTS
      );

      // Select Dr. Vikram Patel (₹749) -> video fee = Math.round(749 * 0.8) = 599
      fireEvent.change(screen.getByLabelText('Doctor'), {
        target: { value: 'doc-4' },
      });
      expect(screen.getByTestId('payable-fee')).toHaveTextContent('₹749');

      fireEvent.click(
        screen.getByRole('radio', { name: /video consultation/i })
      );
      expect(screen.getByTestId('payable-fee')).toHaveTextContent('₹599');

      fireEvent.change(slotSelect, { target: { value: '11:30' } });
      fireEvent.click(screen.getByRole('button', { name: 'Confirm Booking' }));

      const loadingBtn = screen.getByRole('button', { name: 'Booking...' });
      expect(loadingBtn).toBeDisabled();

      // Repeated click while in progress does not trigger second request
      fireEvent.click(loadingBtn);
      expect(fetchSpy).toHaveBeenCalledTimes(1);

      const [url, options] = fetchSpy.mock.calls[0];
      expect(url).toContain('/appointments');
      expect(options.method).toBe('POST');
      expect(options.headers.Authorization).toBe('Bearer jwt-test-token');
      expect(JSON.parse(options.body)).toMatchObject({
        doctorId: 'doc-4',
        timeSlot: '11:30',
        visitType: 'video',
      });

      resolveFetch({
        ok: true,
        status: 201,
        json: () =>
          Promise.resolve({
            appointment: {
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

    it('displays server error message when POST /api/v1/appointments fails', async () => {
      seedAuth('patient');
      vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
        mockJsonResponse({ message: 'Selected time slot is already booked.' }, 409)
      );

      renderApp('/book');

      fireEvent.click(screen.getByRole('button', { name: 'Confirm Booking' }));

      await waitFor(() => {
        expect(
          screen.getByText('Selected time slot is already booked.')
        ).toBeInTheDocument();
      });
    });
  });
});
