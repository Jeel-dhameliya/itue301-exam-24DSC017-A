export const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5001/api/v1';

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest(
  path,
  { method = 'GET', body, token, headers = {} } = {}
) {
  const url = `${API_BASE_URL}${path}`;
  const requestHeaders = { ...headers };

  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  const options = {
    method,
    headers: requestHeaders,
  };

  if (body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  const response = await fetch(url, options);
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      data?.message ||
      data?.error ||
      `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status, data);
  }

  return data;
}

export function loginApi({ email, password }) {
  return apiRequest('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export function registerApi({ name, email, password, phone }) {
  return apiRequest('/auth/register', {
    method: 'POST',
    body: { name, email, password, phone },
  });
}

export function getDoctorsApi() {
  return apiRequest('/doctors', { method: 'GET' });
}

export function updateDoctorAvailabilityApi(doctorId, payload, token) {
  return apiRequest(`/doctors/${doctorId}`, {
    method: 'PATCH',
    body: payload,
    token,
  });
}

export function getMyAppointments(token) {
  return apiRequest('/appointments/my', { method: 'GET', token });
}

export function getAllAppointmentsApi(token) {
  return apiRequest('/appointments', { method: 'GET', token });
}

export function updateAppointmentStatusApi(appointmentId, status, token) {
  return apiRequest(`/appointments/${appointmentId}/status`, {
    method: 'PATCH',
    body: { status },
    token,
  });
}

export function bookAppointmentApi(
  { doctorId, date, timeSlot, visitType },
  token
) {
  return apiRequest('/appointments', {
    method: 'POST',
    body: { doctorId, date, timeSlot, visitType },
    token,
  });
}

export function cancelAppointmentApi(appointmentId, token) {
  return apiRequest(`/appointments/${appointmentId}/cancel`, {
    method: 'PATCH',
    token,
  });
}
