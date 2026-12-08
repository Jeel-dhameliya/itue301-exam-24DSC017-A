import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useAppointments } from '../context/AppointmentContext';
import {
  MOCK_DOCTORS,
  TIME_SLOTS,
  VISIT_TYPES,
} from '../data/mockDoctors';
import { calculatePayableFee } from '../utils/appointmentUtils';

function getTodayISO() {
  return new Date().toISOString().split('T')[0];
}

export default function BookAppointmentPage() {
  const { user } = useAuth();
  const { bookAppointment } = useAppointments();

  const [doctorId, setDoctorId] = useState(MOCK_DOCTORS[0].id);
  const [date, setDate] = useState(getTodayISO());
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[0]);
  const [visitType, setVisitType] = useState('in-person');
  const [confirmation, setConfirmation] = useState(null);
  const [error, setError] = useState('');

  // Derived values computed during rendering (not stored in separate state)
  const selectedDoctor = MOCK_DOCTORS.find((doc) => doc.id === doctorId);
  const baseFee = selectedDoctor ? selectedDoctor.consultationFee : 0;
  const payableFee = calculatePayableFee(baseFee, visitType);

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!selectedDoctor || !date || !timeSlot || !visitType) {
      setError('Please complete all booking fields.');
      return;
    }

    const created = bookAppointment({
      doctorName: selectedDoctor.name,
      date,
      timeSlot,
      visitType,
      fee: payableFee,
      patientEmail: user?.email,
      patientName: user?.name,
    });

    setConfirmation(created);
  };

  return (
    <section className="page-container">
      <div className="page-header">
        <div>
          <span className="eyebrow">Patient Scheduling</span>
          <h1>Book an Appointment</h1>
          <p className="muted">
            Choose your doctor, preferred morning slot, and consultation mode.
          </p>
        </div>
      </div>

      <div className="booking-grid">
        <form onSubmit={handleSubmit} className="card form-stack">
          <div className="form-field">
            <label htmlFor="doctor">Doctor</label>
            <select
              id="doctor"
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
            >
              {MOCK_DOCTORS.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.name} — {doc.specialty} (₹{doc.consultationFee})
                </option>
              ))}
            </select>
          </div>

          <div className="form-row">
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
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
              >
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-field">
            <span className="field-label">Visit Type</span>
            <div className="visit-type-group" role="radiogroup" aria-label="Visit Type">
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

          <button type="submit" className="btn btn-primary">
            Confirm Booking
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
            <span>Payable Fee</span>
            <strong data-testid="payable-fee">₹{payableFee}</strong>
          </div>

          {confirmation && (
            <div className="alert-success" role="status">
              <p>
                Appointment <strong>#{confirmation.appointmentNo}</strong>{' '}
                booked with {confirmation.doctorName}.
              </p>
              <Link to="/my-appointments" className="inline-link">
                View in My Appointments →
              </Link>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
