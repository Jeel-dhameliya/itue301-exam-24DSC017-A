import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  MOCK_DOCTORS,
  TIME_SLOTS,
  VISIT_TYPES,
} from '../data/mockDoctors';
import { bookAppointmentApi, getDoctorsApi } from '../services/api';
import {
  calculatePayableFee,
  formatDateDDMMYYYY,
} from '../utils/appointmentUtils';

function getTodayISO() {
  return new Date().toISOString().split('T')[0];
}

function normalizeDoctor(doc) {
  return {
    id: doc._id || doc.id,
    name: doc.name,
    specialty: doc.specialization || doc.specialty,
    consultationFee: doc.consultationFee,
    isAvailable: doc.isAvailable !== false,
  };
}

export default function BookAppointmentPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState(() =>
    MOCK_DOCTORS.map(normalizeDoctor)
  );
  const [doctorId, setDoctorId] = useState(MOCK_DOCTORS[0].id);
  const [date, setDate] = useState(getTodayISO());
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[0]);
  const [visitType, setVisitType] = useState('in-person');
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadDoctors() {
      try {
        const response = await getDoctorsApi();
        if (!active) return;
        const list = Array.isArray(response)
          ? response
          : response?.data || response?.doctors || [];
        if (list.length > 0) {
          const normalized = list.map(normalizeDoctor);
          setDoctors(normalized);
          const firstAvailable =
            normalized.find((d) => d.isAvailable) || normalized[0];
          setDoctorId(firstAvailable.id);
        }
      } catch {
        // Keep fallback doctor list if API is unreachable
      }
    }

    loadDoctors();
    return () => {
      active = false;
    };
  }, []);

  // Derived values computed during rendering (not stored in separate state)
  const selectedDoctor = doctors.find((doc) => doc.id === doctorId);
  const baseFee = selectedDoctor ? selectedDoctor.consultationFee : 0;
  const estimatedFee = calculatePayableFee(baseFee, visitType);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    setError('');
    setConfirmation(null);

    if (!doctorId || !date || !timeSlot || !visitType) {
      setError('Please complete all booking fields.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await bookAppointmentApi(
        { doctorId, date, timeSlot, visitType },
        token
      );
      const created = response?.appointment || response?.data || response;
      setConfirmation({
        ...created,
        doctorName: created.doctorName || selectedDoctor?.name,
        date: created.date || date,
        timeSlot: created.timeSlot || timeSlot,
        visitType: created.visitType || visitType,
        fee: created.fee ?? estimatedFee,
      });
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError(err.message || 'Unable to book appointment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="page-container">
      <div className="page-header">
        <div>
          <span className="eyebrow">Patient Scheduling</span>
          <h1>Book an Appointment</h1>
          <p className="muted">
            Select a specialist, choose a morning slot, and pick your visit
            mode.
          </p>
        </div>
      </div>

      <div className="booking-grid">
        <form onSubmit={handleSubmit} className="card form-stack">
          <div className="form-field">
            <span className="field-label">Select Doctor</span>
            <div className="doctor-cards-grid">
              {doctors.map((doc) => {
                const isSelected = doc.id === doctorId;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    aria-pressed={isSelected}
                    className={`doctor-select-card ${
                      isSelected ? 'selected' : ''
                    }`}
                    onClick={() => setDoctorId(doc.id)}
                  >
                    <div className="doctor-select-top">
                      <span className="doctor-select-name">{doc.name}</span>
                      <span
                        className={`avail-tag ${
                          doc.isAvailable ? 'on' : 'off'
                        }`}
                      >
                        {doc.isAvailable ? 'Available' : 'Unavailable'}
                      </span>
                    </div>
                    <span className="doctor-select-spec">{doc.specialty}</span>
                    <div className="doctor-select-bottom">
                      <span>Consultation</span>
                      <span>₹{doc.consultationFee}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="date">Date</label>
            <input
              id="date"
              type="date"
              value={date}
              min={getTodayISO()}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="timeSlot">Time Slot</label>
            <select
              id="timeSlot"
              className="sr-only-select"
              value={timeSlot}
              onChange={(e) => setTimeSlot(e.target.value)}
            >
              {TIME_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
            <div className="slot-pills-grid" role="group" aria-label="Morning Time Slots">
              {TIME_SLOTS.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  className={`slot-pill ${timeSlot === slot ? 'selected' : ''}`}
                  onClick={() => setTimeSlot(slot)}
                >
                  {slot}
                </button>
              ))}
            </div>
          </div>

          <div className="form-field">
            <span className="field-label">Visit Type</span>
            <div
              className="visit-type-group"
              role="radiogroup"
              aria-label="Visit Type"
            >
              {VISIT_TYPES.map((type) => (
                <label
                  key={type.value}
                  className={`visit-option ${
                    visitType === type.value ? 'selected' : ''
                  }`}
                >
                  <input
                    type="radio"
                    name="visitType"
                    value={type.value}
                    checked={visitType === type.value}
                    onChange={(e) => setVisitType(e.target.value)}
                  />
                  <span>{type.label}</span>
                </label>
              ))}
            </div>
          </div>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting}
          >
            {submitting ? 'Booking...' : 'Confirm Booking'}
          </button>
        </form>

        <aside className="card summary-card" aria-label="Fee summary">
          <h2>Fee Summary</h2>
          <dl className="summary-list">
            <div>
              <dt>Doctor</dt>
              <dd>{selectedDoctor?.name}</dd>
            </div>
            <div>
              <dt>Specialty</dt>
              <dd>{selectedDoctor?.specialty}</dd>
            </div>
            <div>
              <dt>Schedule</dt>
              <dd>
                {formatDateDDMMYYYY(date)} • {timeSlot}
              </dd>
            </div>
            <div>
              <dt>Availability</dt>
              <dd>
                {selectedDoctor?.isAvailable ? 'Available' : 'Unavailable'}
              </dd>
            </div>
            <div>
              <dt>Consultation Fee</dt>
              <dd>₹{baseFee}</dd>
            </div>
            <div>
              <dt>Visit Type</dt>
              <dd className="capitalize">{visitType}</dd>
            </div>
            {visitType === 'video' && (
              <div>
                <dt>Video Discount</dt>
                <dd className="discount-text">20% applied</dd>
              </div>
            )}
          </dl>

          <div className="payable-box">
            <span>Estimated Payable Fee</span>
            <strong data-testid="payable-fee">₹{estimatedFee}</strong>
          </div>
        </aside>
      </div>

      {confirmation && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-confirmed-title"
        >
          <div className="modal-card">
            <div className="modal-check-circle" aria-hidden="true">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                <path
                  d="M5 13l4 4L19 7"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <h2 id="booking-confirmed-title">Your Booking is Confirmed!</h2>
            <p className="modal-subtitle">
              Your appointment has been scheduled and an SMS reminder will be
              dispatched shortly.
            </p>

            <dl className="modal-details">
              <div>
                <dt>Appointment No</dt>
                <dd>#{confirmation.appointmentNo}</dd>
              </div>
              <div>
                <dt>Doctor</dt>
                <dd>{confirmation.doctorName}</dd>
              </div>
              <div>
                <dt>Date & Time</dt>
                <dd>
                  {formatDateDDMMYYYY(confirmation.date)} •{' '}
                  {confirmation.timeSlot}
                </dd>
              </div>
              <div>
                <dt>Visit Type</dt>
                <dd className="capitalize">{confirmation.visitType}</dd>
              </div>
              <div>
                <dt>Payable Fee</dt>
                <dd>₹{confirmation.fee}</dd>
              </div>
            </dl>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setConfirmation(null)}
              >
                Book Another
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => navigate('/my-appointments')}
              >
                View My Appointments
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
