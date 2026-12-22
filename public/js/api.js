const TOKEN_KEY = "courierpro_auth_token";

export function getAuthToken() {
  try { return sessionStorage.getItem(TOKEN_KEY) || ""; } catch { return ""; }
}

export function setAuthToken(token) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {}
}

async function apiRequest(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  const token = getAuthToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getConfig: () => apiRequest("/api/config"),
  updateConfig: (payload) => apiRequest("/api/config", { method: "PUT", body: JSON.stringify(payload) }),
  getDistance: (address, mode = "dest") => apiRequest(`/api/distance?address=${encodeURIComponent(address)}&mode=${encodeURIComponent(mode)}`),
  getDistanceByCoords: (lat, lng) => apiRequest(`/api/distance?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`),
  createBooking: (payload) => apiRequest("/api/book", { method: "POST", body: JSON.stringify(payload) }),
  sendEnquiry: (payload) => apiRequest("/api/enquiry", { method: "POST", body: JSON.stringify(payload) }),
  listBookings: () => apiRequest("/api/bookings"),
  updateBooking: (payload) => apiRequest("/api/bookings", { method: "PATCH", body: JSON.stringify(payload) }),
  login: (email, password) => apiRequest("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  listStaff: () => apiRequest("/api/staff"),
  addStaff: (payload) => apiRequest("/api/staff", { method: "POST", body: JSON.stringify(payload) }),
  deleteStaff: (id) => apiRequest(`/api/staff?id=${encodeURIComponent(id)}`, { method: "DELETE" })
};
