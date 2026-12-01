import axios from "axios";

export const AUTH_TOKEN_KEY = "bokbok_auth_token";
export const AUTH_USER_KEY = "bokbok_auth_user";

export function getStoredAuthToken() {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

const api = axios.create({
  baseURL: import.meta.env.VITE_BACKEND_URL,
  timeout: 10000,
});

api.interceptors.request.use((config) => {
  const token = getStoredAuthToken();
  if (token && !config.headers?.Authorization) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Rooms & Messages
export const createRoom = (payload) => api.post("/rooms", payload);
export const getPublicRooms = () => api.get("/rooms/public");
export const getRoomById = (roomId) => api.get(`/rooms/${roomId}`);
export const getMessages = (roomId, page = 1, limit = 50, ticket = null) =>
  api.get(`/messages/${roomId}?page=${page}&limit=${limit}`, {
    headers: ticket ? { "x-room-ticket": ticket } : undefined,
  });

export const postMessage = (roomId, payload, ticket = null) =>
  api.post(`/messages/${roomId}`, payload, {
    headers: ticket ? { "x-room-ticket": ticket } : undefined,
  });

export const verifyRoomAccess = (roomId, payload) =>
  api.post(`/rooms/${roomId}/verify`, payload);

export const toggleRoomLock = (roomId, locked, adminToken) =>
  api.post(
    `/rooms/${roomId}/lock`,
    { locked },
    { headers: { "x-admin-token": adminToken } }
  );

export const createOneTimeInvite = (roomId, adminToken) =>
  api.post(
    `/rooms/${roomId}/invites`,
    {},
    { headers: { "x-admin-token": adminToken } }
  );

export const burnRoomNow = (roomId, adminToken) =>
  api.delete(`/rooms/${roomId}`, {
    headers: { "x-admin-token": adminToken },
  });

// Arcade
export const getArcadeTables = () => api.get("/arcade/tables");
export const getArcadeTable = (code) => api.get(`/arcade/tables/${code}`);
export const createArcadeTable = (payload) => api.post("/arcade/tables", payload);

// Auth & Account Dashboard
export const signUpUser = (payload) => api.post("/auth/signup", payload);
export const signInUser = (payload) => api.post("/auth/signin", payload);
export const requestPasswordReset = (payload) => api.post("/auth/forgot-password", payload);
export const resetPassword = (payload) => api.post("/auth/reset-password", payload);
export const getAccountDashboard = () => api.get("/auth/dashboard");
export const clearAccountHistory = () => api.post("/auth/clear-history");
export const deleteAccount = () => api.delete("/auth/account");

export default api;
