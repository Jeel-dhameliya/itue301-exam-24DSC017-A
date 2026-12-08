import { createContext, useContext, useState } from 'react';

const APPOINTMENTS_STORAGE_KEY = 'medislot_appointments';

const AppointmentContext = createContext(null);

function readStoredAppointments() {
  try {
    const raw = localStorage.getItem(APPOINTMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveAppointments(list) {
  try {
    localStorage.setItem(APPOINTMENTS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage errors
  }
}

export function AppointmentProvider({ children }) {
  const [appointments, setAppointments] = useState(readStoredAppointments);

  const bookAppointment = ({
    doctorName,
    date,
    timeSlot,
    visitType,
    fee,
    patientEmail,
    patientName,
  }) => {
    const nextNumber = `MS-${String(1001 + appointments.length)}`;
    const newAppointment = {
      appointmentNo: nextNumber,
      doctorName,
      date,
      timeSlot,
      visitType,
      status: 'booked',
      fee,
      patientEmail: patientEmail || '',
      patientName: patientName || 'Patient',
    };

    setAppointments((prev) => {
      const updated = [newAppointment, ...prev];
      saveAppointments(updated);
      return updated;
    });

    return newAppointment;
  };

  const cancelAppointment = (appointmentNo) => {
    setAppointments((prev) => {
      const updated = prev.map((appt) =>
        appt.appointmentNo === appointmentNo && appt.status === 'booked'
          ? { ...appt, status: 'cancelled' }
          : appt
      );
      saveAppointments(updated);
      return updated;
    });
  };

  const updateAppointmentStatus = (appointmentNo, status) => {
    setAppointments((prev) => {
      const updated = prev.map((appt) =>
        appt.appointmentNo === appointmentNo ? { ...appt, status } : appt
      );
      saveAppointments(updated);
      return updated;
    });
  };

  return (
    <AppointmentContext.Provider
      value={{
        appointments,
        bookAppointment,
        cancelAppointment,
        updateAppointmentStatus,
      }}
    >
      {children}
    </AppointmentContext.Provider>
  );
}

export function useAppointments() {
  const context = useContext(AppointmentContext);
  if (!context) {
    throw new Error(
      'useAppointments must be used inside an AppointmentProvider'
    );
  }
  return context;
}

export default AppointmentContext;
