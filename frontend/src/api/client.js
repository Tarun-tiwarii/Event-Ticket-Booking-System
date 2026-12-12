const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const TOKEN_KEY = 'token';
const USER_KEY = 'user';

export function getStoredSession() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const rawUser = localStorage.getItem(USER_KEY);
    const user = rawUser ? JSON.parse(rawUser) : null;
    if (!token || !user) {
      return { token: null, user: null };
    }
    return { token, user };
  } catch {
    return { token: null, user: null };
  }
}

export function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function request(path, options = {}) {
  const { token } = getStoredSession();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    const error = new Error(data?.error || data?.message || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }

  return data;
}

export async function registerUser({ name, email, password, role }) {
  return request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password, role }),
  });
}

export async function loginUser({ email, password }) {
  return request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function fetchUpcomingEvents() {
  const data = await request('/events');
  return data.events || [];
}

export async function searchEvents(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      params.set(key, String(value).trim());
    }
  });

  const query = params.toString();
  const path = query ? `/events/search?${query}` : '/events/search';
  const data = await request(path);
  return data.events || [];
}

export async function bookEventTickets(eventId, tickets) {
  const data = await request(`/events/${eventId}/book`, {
    method: 'POST',
    body: JSON.stringify({ tickets }),
  });
  return data.booking;
}

export async function fetchMyBookings() {
  const data = await request('/bookings/me');
  return data.bookings || [];
}

export async function cancelBooking(bookingId) {
  const data = await request(`/bookings/${bookingId}/cancel`, {
    method: 'POST',
  });
  return data.booking;
}

export async function createEvent(eventData) {
  const data = await request('/events', {
    method: 'POST',
    body: JSON.stringify(eventData),
  });
  return data.event;
}

export async function updateEvent(eventId, eventData) {
  const data = await request(`/events/${eventId}`, {
    method: 'PUT',
    body: JSON.stringify(eventData),
  });
  return data.event;
}

export async function deleteEvent(eventId) {
  return request(`/events/${eventId}`, {
    method: 'DELETE',
  });
}

export async function addEventSeats(eventId, seats) {
  const data = await request(`/events/${eventId}/add-seats`, {
    method: 'POST',
    body: JSON.stringify({ seats }),
  });
  return data.event;
}
