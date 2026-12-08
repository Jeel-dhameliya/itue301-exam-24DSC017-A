export const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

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

export function getMyAppointments(token) {
  return apiRequest('/appointments/my', { method: 'GET', token });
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
