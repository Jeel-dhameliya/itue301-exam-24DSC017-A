import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppointmentCard from '../components/AppointmentCard';
import { useAuth } from '../context/AuthContext';
import {
  getAllAppointmentsApi,
  getDoctorsApi,
  updateAppointmentStatusApi,
  updateDoctorAvailabilityApi,
} from '../services/api';

const NEXT_STATUS_ACTION = {
  booked: { next: 'checked-in', label: 'Check In' },
  'checked-in': { next: 'in-consultation', label: 'Start Consultation' },
  'in-consultation': { next: 'completed', label: 'Mark Completed' },
};

function normalizeAppointment(item) {
  return {
    id: item._id || item.id || item.appointmentNo,
    appointmentNo: item.appointmentNo,
    doctorName:
      item.doctorName || item.doctorId?.name || item.doctor?.name || 'Doctor',
    patientName: item.patientId?.name || item.patientName || '',
    date: item.date,
    timeSlot: item.timeSlot,
    visitType: item.visitType,
    status: item.status,
    fee: item.fee,
  };
}

export default function DoctorPanel() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [loadingAppointments, setLoadingAppointments] = useState(true);
  const [appointmentsError, setAppointmentsError] = useState('');
  const [updatingApptId, setUpdatingApptId] = useState('');

  const [doctors, setDoctors] = useState([]);
  const [updatingDocId, setUpdatingDocId] = useState('');
  const [availError, setAvailError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadData() {
      setLoadingAppointments(true);
      setAppointmentsError('');

      try {
        const [apptsRes, docsRes] = await Promise.all([
          getAllAppointmentsApi(token),
          getDoctorsApi(),
        ]);

        if (!active) return;

        const apptsList = Array.isArray(apptsRes)
          ? apptsRes
          : apptsRes?.data || apptsRes?.appointments || [];
        setAppointments(apptsList.map(normalizeAppointment));

        const docsList = Array.isArray(docsRes) ? docsRes : docsRes?.data || [];
        setDoctors(docsList);
      } catch (err) {
        if (!active) return;
        if (err.status === 401) {
          logout();
          navigate('/', { replace: true });
          return;
        }
        setAppointmentsError(
          err.message || 'Unable to load clinic appointments.'
        );
      } finally {
        if (active) {
          setLoadingAppointments(false);
        }
      }
    }

    loadData();
    return () => {
      active = false;
    };
  }, [token, logout, navigate]);

  const handleToggleAvailability = async (doctor) => {
    const docId = doctor._id || doctor.id;
    setAvailError('');
    setUpdatingDocId(docId);

    try {
      const res = await updateDoctorAvailabilityApi(
        docId,
        { isAvailable: !doctor.isAvailable },
        token
      );
      const updated = res?.data || res;
      setDoctors((prev) =>
        prev.map((d) => ((d._id || d.id) === docId ? updated : d))
      );
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setAvailError(err.message || 'Unable to update doctor availability.');
    } finally {
      setUpdatingDocId('');
    }
  };

  const handleStatusUpdate = async (appointmentId, nextStatus) => {
    setAppointmentsError('');
    setUpdatingApptId(appointmentId);

    try {
      const res = await updateAppointmentStatusApi(
        appointmentId,
        nextStatus,
        token
      );
      const updatedRaw = res?.data || res?.appointment || res;
      setAppointments((prev) =>
        prev.map((appt) =>
          appt.id === appointmentId
            ? normalizeAppointment({ ...appt, ...updatedRaw })
            : appt
        )
      );
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setAppointmentsError(
        err.message || 'Unable to update appointment status.'
      );
    } finally {
      setUpdatingApptId('');
    }
  };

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
            Manage clinic availability, daily patient queue, and consultation
            statuses.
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

      {doctors.length > 0 && (
        <div className="doctor-panel-section">
          <h2 className="section-title">Doctor Availability Controls</h2>
          {availError && (
            <p className="form-error error-banner" role="alert">
              {availError}
            </p>
          )}
          <div className="doctor-availability-grid">
            {doctors.map((doc) => {
              const docId = doc._id || doc.id;
              return (
                <div key={docId} className="doctor-avail-card">
                  <div>
                    <h3>{doc.name}</h3>
                    <p>{doc.specialization}</p>
                  </div>
                  <button
                    type="button"
                    className={`btn btn-sm ${
                      doc.isAvailable ? 'btn-primary' : 'btn-outline'
                    }`}
                    disabled={updatingDocId === docId}
                    onClick={() => handleToggleAvailability(doc)}
                  >
                    {updatingDocId === docId
                      ? 'Updating...'
                      : doc.isAvailable
                      ? 'Available'
                      : 'Unavailable'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="doctor-panel-section">
        <h2 className="section-title">Appointment Queue</h2>
        {appointmentsError && (
          <p className="form-error error-banner" role="alert">
            {appointmentsError}
          </p>
        )}
        {loadingAppointments ? (
          <div className="card loading-state" role="status">
            Loading clinic queue...
          </div>
        ) : appointments.length === 0 ? (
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
                <div key={appt.id} className="doctor-card-wrapper">
                  <AppointmentCard
                    appointmentNo={appt.appointmentNo}
                    doctorName={
                      appt.patientName
                        ? `${appt.doctorName} (${appt.patientName})`
                        : appt.doctorName
                    }
                    date={appt.date}
                    timeSlot={appt.timeSlot}
                    visitType={appt.visitType}
                    status={appt.status}
                    fee={appt.fee}
                  />
                  {action && (
                    <div className="doctor-actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={updatingApptId === appt.id}
                        onClick={() => handleStatusUpdate(appt.id, action.next)}
                      >
                        {updatingApptId === appt.id
                          ? 'Updating...'
                          : action.label}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
