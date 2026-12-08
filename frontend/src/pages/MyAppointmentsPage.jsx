import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import AppointmentCard from '../components/AppointmentCard';
import { useAuth } from '../context/AuthContext';
import { cancelAppointmentApi, getMyAppointments } from '../services/api';

const STATUS_OPTIONS = [
  'all',
  'booked',
  'checked-in',
  'in-consultation',
  'completed',
  'cancelled',
];

const VISIT_TYPE_OPTIONS = ['all', 'in-person', 'video'];

function normalizeAppointment(item) {
  return {
    id: item._id || item.id || item.appointmentNo,
    appointmentNo: item.appointmentNo,
    doctorName:
      item.doctorName || item.doctorId?.name || item.doctor?.name || 'Doctor',
    date: item.date,
    timeSlot: item.timeSlot,
    visitType: item.visitType,
    status: item.status,
    fee: item.fee,
  };
}

export default function MyAppointmentsPage() {
  const { token, role, logout } = useAuth();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelError, setCancelError] = useState('');

  const [statusFilter, setStatusFilter] = useState('all');
  const [visitTypeFilter, setVisitTypeFilter] = useState('all');

  useEffect(() => {
    if (role === 'doctor') return undefined;
    let active = true;

    async function fetchAppointments() {
      setLoading(true);
      setError('');

      try {
        const data = await getMyAppointments(token);
        if (!active) return;

        const list = Array.isArray(data)
          ? data
          : data?.appointments || data?.data || [];
        setAppointments(list.map(normalizeAppointment));
      } catch (err) {
        if (!active) return;
        if (err.status === 401) {
          logout();
          navigate('/', { replace: true });
          return;
        }
        setError('Unable to load your appointments. Please try again.');
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchAppointments();
    return () => {
      active = false;
    };
  }, [token, role, logout, navigate]);

  if (role === 'doctor') {
    return <Navigate to="/doctor" replace />;
  }

  const handleCancel = async (appointmentNo) => {
    setCancelError('');
    const target = appointments.find(
      (appt) => appt.appointmentNo === appointmentNo
    );
    const targetId = target?.id || appointmentNo;

    try {
      const response = await cancelAppointmentApi(targetId, token);
      const updatedRaw =
        response?.appointment || response?.data || response || {};
      const updated = normalizeAppointment({
        ...target,
        ...updatedRaw,
        status: updatedRaw.status || 'cancelled',
      });

      setAppointments((prev) =>
        prev.map((appt) =>
          appt.id === targetId || appt.appointmentNo === appointmentNo
            ? updated
            : appt
        )
      );
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setCancelError(
        err.message || 'Unable to cancel appointment. Please try again.'
      );
    }
  };

  // Combined frontend filtering on already-fetched appointments
  const visibleAppointments = appointments.filter((appt) => {
    const matchesStatus =
      statusFilter === 'all' || appt.status === statusFilter;
    const matchesVisitType =
      visitTypeFilter === 'all' || appt.visitType === visitTypeFilter;
    return matchesStatus && matchesVisitType;
  });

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

      <div className="filters-panel">
        <div className="form-field">
          <label htmlFor="status-filter">Status</label>
          <select
            id="status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            {STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>

        <div className="form-field">
          <label htmlFor="visit-type-filter">Visit Type</label>
          <select
            id="visit-type-filter"
            value={visitTypeFilter}
            onChange={(e) => setVisitTypeFilter(e.target.value)}
          >
            {VISIT_TYPE_OPTIONS.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>
      </div>

      {cancelError && (
        <div className="form-error error-banner" role="alert">
          {cancelError}
        </div>
      )}

      {loading ? (
        <div className="card loading-state" role="status">
          Loading your appointments...
        </div>
      ) : error ? (
        <div className="form-error error-banner" role="alert">
          {error}
        </div>
      ) : visibleAppointments.length === 0 ? (
        <div className="card empty-state">
          <h2>No appointments found</h2>
          <p className="muted">
            {appointments.length === 0
              ? 'You have not booked any clinic appointments yet.'
              : 'No appointments match the selected filters.'}
          </p>
          <Link to="/book" className="btn btn-primary">
            Schedule Consultation
          </Link>
        </div>
      ) : (
        <div className="cards-grid">
          {visibleAppointments.map((appt) => (
            <AppointmentCard
              key={appt.id || appt.appointmentNo}
              appointmentNo={appt.appointmentNo}
              doctorName={appt.doctorName}
              date={appt.date}
              timeSlot={appt.timeSlot}
              visitType={appt.visitType}
              status={appt.status}
              fee={appt.fee}
              onCancel={handleCancel}
            />
          ))}
        </div>
      )}
    </section>
  );
}
