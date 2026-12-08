import { useState } from 'react';
import { Link } from 'react-router-dom';
import AppointmentCard from '../components/AppointmentCard';
import { useAuth } from '../context/AuthContext';
import { useAppointments } from '../context/AppointmentContext';

export default function MyAppointmentsPage() {
  const { user } = useAuth();
  const { appointments, cancelAppointment } = useAppointments();
  const [statusFilter, setStatusFilter] = useState('all');

  const myAppointments = appointments.filter(
    (appt) => !appt.patientEmail || appt.patientEmail === user?.email
  );

  const visibleAppointments =
    statusFilter === 'all'
      ? myAppointments
      : myAppointments.filter((appt) => appt.status === statusFilter);

  return (
    <section className="page-container">
      <div className="page-header">
        <div>
          <span className="eyebrow">Patient Dashboard</span>
          <h1>My Appointments</h1>
          <p className="muted">
            Track upcoming consultations, video visits, and cancellations.
          </p>
        </div>
        <Link to="/book" className="btn btn-primary">
          + Book Appointment
        </Link>
      </div>

      <div className="filter-bar" role="group" aria-label="Filter appointments">
        {['all', 'booked', 'checked-in', 'in-consultation', 'completed', 'cancelled'].map(
          (status) => (
            <button
              key={status}
              type="button"
              className={`filter-chip ${statusFilter === status ? 'active' : ''}`}
              onClick={() => setStatusFilter(status)}
            >
              {status}
            </button>
          )
        )}
      </div>

      {visibleAppointments.length === 0 ? (
        <div className="card empty-state">
          <h2>No appointments found</h2>
          <p className="muted">
            {myAppointments.length === 0
              ? 'You have not booked any clinic appointments yet.'
              : `No appointments match the "${statusFilter}" filter.`}
          </p>
          <Link to="/book" className="btn btn-primary">
            Schedule Consultation
          </Link>
        </div>
      ) : (
        <div className="cards-grid">
          {visibleAppointments.map((appt) => (
            <AppointmentCard
              key={appt.appointmentNo}
              appointmentNo={appt.appointmentNo}
              doctorName={appt.doctorName}
              date={appt.date}
              timeSlot={appt.timeSlot}
              visitType={appt.visitType}
              status={appt.status}
              fee={appt.fee}
              onCancel={cancelAppointment}
            />
          ))}
        </div>
      )}
    </section>
  );
}
