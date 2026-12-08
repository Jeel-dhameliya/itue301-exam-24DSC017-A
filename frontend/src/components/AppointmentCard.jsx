import { formatDateDDMMYYYY } from '../utils/appointmentUtils';

const STATUS_STYLE_MAP = {
  booked: 'status-pill--booked',
  'checked-in': 'status-pill--checked-in',
  'in-consultation': 'status-pill--in-consultation',
  completed: 'status-pill--completed',
  cancelled: 'status-pill--cancelled',
};

function getDoctorInitials(name) {
  if (!name) return 'DR';
  const cleaned = String(name).replace(/^Dr\.?\s+/i, '').trim();
  const parts = cleaned.split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');
}

export default function AppointmentCard({
  appointmentNo,
  doctorName,
  date,
  timeSlot,
  visitType,
  status,
  fee,
  onCancel,
}) {
  const formattedDate = formatDateDDMMYYYY(date);
  const statusClass = STATUS_STYLE_MAP[status] || 'status-pill--cancelled';

  return (
    <article className="appointment-card" data-testid="appointment-card">
      <div className="appointment-card-header">
        <div className="doctor-title-row">
          <div className="doc-avatar" aria-hidden="true">
            {getDoctorInitials(doctorName)}
          </div>
          <div>
            <span className="appointment-no">#{appointmentNo}</span>
            <h3 className="appointment-doctor">{doctorName}</h3>
          </div>
        </div>
        <div className="appointment-badges">
          {visitType === 'video' && (
            <span className="video-tag" data-testid="video-tag">
              VIDEO
            </span>
          )}
          <span
            className={`status-pill ${statusClass}`}
            data-testid="status-pill"
          >
            {status}
          </span>
        </div>
      </div>

      <dl className="appointment-meta">
        <div>
          <dt>Date</dt>
          <dd>{formattedDate}</dd>
        </div>
        <div>
          <dt>Time Slot</dt>
          <dd>{timeSlot}</dd>
        </div>
        <div>
          <dt>Visit Type</dt>
          <dd className="capitalize">{visitType}</dd>
        </div>
        <div>
          <dt>Consultation Fee</dt>
          <dd>₹{fee}</dd>
        </div>
      </dl>

      {status === 'booked' && typeof onCancel === 'function' && (
        <div className="appointment-card-footer">
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => onCancel(appointmentNo)}
          >
            Cancel
          </button>
        </div>
      )}
    </article>
  );
}
