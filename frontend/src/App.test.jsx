import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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

describe('MediSlot Task 1', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('AppointmentCard', () => {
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

  describe('Routing, AuthContext, and ProtectedRoute', () => {
    it('redirects unauthenticated users from /book, /my-appointments, and /doctor to /', () => {
      for (const route of ['/book', '/my-appointments', '/doctor']) {
        const { unmount } = renderApp(route);
        expect(
          screen.getByRole('heading', { name: /sign in to your account/i })
        ).toBeInTheDocument();
        unmount();
      }
    });

    it('redirects authenticated patient from /doctor to /my-appointments', () => {
      const { unmount } = renderApp('/');

      fireEvent.click(
        screen.getByRole('button', { name: 'Fill Patient Demo' })
      );
      fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

      expect(
        screen.getByRole('heading', { name: /book an appointment/i })
      ).toBeInTheDocument();
      unmount();

      renderApp('/doctor');
      expect(
        screen.getByRole('heading', { name: /my appointments/i })
      ).toBeInTheDocument();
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

  describe('Booking Form, Slots, and Video Fee Calculation', () => {
    it('renders exact time slots, computes 80% rounded video fee, books appointment, and cancels it', () => {
      renderApp('/');

      fireEvent.click(
        screen.getByRole('button', { name: 'Fill Patient Demo' })
      );
      fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

      const slotSelect = screen.getByLabelText('Time Slot');
      const optionValues = Array.from(slotSelect.options).map((o) => o.value);
      expect(optionValues).toEqual(TIME_SLOTS);
      expect(optionValues).toEqual([
        '09:00',
        '09:30',
        '10:00',
        '10:30',
        '11:00',
        '11:30',
        '12:00',
        '12:30',
      ]);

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

      expect(screen.getByText(/#MS-1001/)).toBeInTheDocument();

      fireEvent.click(
        screen.getByRole('link', { name: /view in my appointments/i })
      );

      expect(
        screen.getByRole('heading', { name: 'My Appointments' })
      ).toBeInTheDocument();
      expect(screen.getByTestId('video-tag')).toHaveTextContent('VIDEO');
      expect(screen.getByText('₹599')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(screen.getByTestId('status-pill')).toHaveClass(
        'status-pill--cancelled'
      );
      expect(
        screen.queryByRole('button', { name: 'Cancel' })
      ).not.toBeInTheDocument();
    });
  });
});
