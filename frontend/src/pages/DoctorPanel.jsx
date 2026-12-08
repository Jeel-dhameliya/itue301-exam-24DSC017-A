import AppointmentCard from '../components/AppointmentCard';
import { useAppointments } from '../context/AppointmentContext';

const NEXT_STATUS_ACTION = {
  booked: { next: 'checked-in', label: 'Check In' },
  'checked-in': { next: 'in-consultation', label: 'Start Consultation' },
  'in-consultation': { next: 'completed', label: 'Mark Completed' },
};

export default function DoctorPanel() {
  const { appointments, cancelAppointment, updateAppointmentStatus } =
    useAppointments();

  const totalCount = appointments.length;
  const bookedCount = appointments.filter((a) => a.status === 'booked').length;
  const activeCount = appointments.filter(
    (a) => a.status === 'checked-in' || a.status === 'in-consultation'
  ).length;
  const completedCount = appointments.filter(
    (a) => a.status === 'completed'
  ).length;

  return (
    <section className="page-container">
      <div className="page-header">
        <div>
          <span className="eyebrow">Doctor Workspace</span>
          <h1>Doctor Panel</h1>
          <p className="muted">
            Manage daily clinic queue, check-ins, and consultation statuses.
          </p>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <span>Total Appointments</span>
          <strong>{totalCount}</strong>
        </div>
        <div className="stat-card">
          <span>Booked</span>
          <strong>{bookedCount}</strong>
        </div>
        <div className="stat-card">
          <span>In Clinic / Active</span>
          <strong>{activeCount}</strong>
        </div>
        <div className="stat-card">
          <span>Completed</span>
          <strong>{completedCount}</strong>
        </div>
      </div>

      {appointments.length === 0 ? (
        <div className="card empty-state">
          <h2>No clinic appointments queued</h2>
          <p className="muted">
            New patient bookings will appear here for consultation management.
          </p>
        </div>
      ) : (
        <div className="cards-grid">
          {appointments.map((appt) => {
            const action = NEXT_STATUS_ACTION[appt.status];
            return (
              <div key={appt.appointmentNo} className="doctor-card-wrapper">
                <AppointmentCard
                  appointmentNo={appt.appointmentNo}
                  doctorName={appt.doctorName}
                  date={appt.date}
                  timeSlot={appt.timeSlot}
                  visitType={appt.visitType}
                  status={appt.status}
                  fee={appt.fee}
                  onCancel={cancelAppointment}
                />
                {action && (
                  <div className="doctor-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() =>
                        updateAppointmentStatus(appt.appointmentNo, action.next)
                      }
                    >
                      {action.label}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
