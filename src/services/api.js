import axios from "axios";

export const AUTH_TOKEN_KEY = "bokbok_auth_token";
export const REFRESH_TOKEN_KEY = "bokbok_refresh_token";
export const AUTH_USER_KEY = "bokbok_auth_user";
export const GUEST_TOKEN_KEY = "bokbok_guest_token";
export const ADMIN_PANEL_TOKEN_KEY = "bokbok_admin_panel_token";

export function getStoredAuthToken() {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function getStoredRefreshToken() {
  try {
    return localStorage.getItem(REFRESH_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function getStoredGuestToken() {
  try {
    return sessionStorage.getItem(GUEST_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function getStoredAdminPanelToken() {
  try {
    return sessionStorage.getItem(ADMIN_PANEL_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function setStoredAdminPanelToken(token) {
  try {
    if (token) sessionStorage.setItem(ADMIN_PANEL_TOKEN_KEY, token);
    else sessionStorage.removeItem(ADMIN_PANEL_TOKEN_KEY);
  } catch {
    // ignore storage errors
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
  } else if (!token) {
    const guestToken = getStoredGuestToken();
    if (guestToken && !config.headers?.["x-guest-token"]) {
      config.headers = config.headers || {};
      config.headers["x-guest-token"] = guestToken;
    }
  }
  return config;
});

let pendingRefreshPromise = null;

function notifySessionUpdated(detail) {
  try {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("bokbok:session-updated", { detail }));
    }
  } catch {
    // ignore
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config;
    const status = error?.response?.status;
    const url = String(originalRequest?.url || "");
    const skipRefresh =
      !originalRequest ||
      originalRequest._retry ||
      status !== 401 ||
      url.includes("/auth/signin") ||
      url.includes("/auth/signup") ||
      url.includes("/auth/refresh") ||
      url.includes("/admin/login");

    if (skipRefresh) {
      return Promise.reject(error);
    }

    const storedRefresh = getStoredRefreshToken();
    if (!storedRefresh) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      if (!pendingRefreshPromise) {
        pendingRefreshPromise = axios
          .post(
            `${import.meta.env.VITE_BACKEND_URL || ""}/auth/refresh`,
            { refreshToken: storedRefresh },
            { timeout: 10000 }
          )
          .then((res) => {
            const payload = res.data?.data;
            if (!payload?.token || !payload?.user) {
              throw new Error("Invalid refresh response");
            }
            try {
              localStorage.setItem(AUTH_TOKEN_KEY, payload.token);
              if (payload.refreshToken) {
                localStorage.setItem(REFRESH_TOKEN_KEY, payload.refreshToken);
              }
              localStorage.setItem(AUTH_USER_KEY, JSON.stringify(payload.user));
            } catch {
              // ignore storage errors
            }
            notifySessionUpdated({
              token: payload.token,
              refreshToken: payload.refreshToken || storedRefresh,
              user: payload.user,
            });
            return payload.token;
          })
          .catch((refreshErr) => {
            try {
              localStorage.removeItem(AUTH_TOKEN_KEY);
              localStorage.removeItem(REFRESH_TOKEN_KEY);
              localStorage.removeItem(AUTH_USER_KEY);
            } catch {
              // ignore storage errors
            }
            notifySessionUpdated({ token: "", refreshToken: "", user: null });
            throw refreshErr;
          })
          .finally(() => {
            pendingRefreshPromise = null;
          });
      }

      const nextToken = await pendingRefreshPromise;
      originalRequest.headers = originalRequest.headers || {};
      originalRequest.headers.Authorization = `Bearer ${nextToken}`;
      return api(originalRequest);
    } catch {
      return Promise.reject(error);
    }
  }
);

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
export const recordGuestBotMatch = (payload) => api.post("/arcade/bot-match", payload);

// Auth & Account Dashboard
export const checkUsernameAvailability = (username, signal) =>
  api.get("/auth/check-username", { params: { username }, signal });
export const signUpUser = (payload) => api.post("/auth/signup", payload);
export const signInUser = (payload) => api.post("/auth/signin", payload);
export const refreshAuthSession = (refreshToken) => api.post("/auth/refresh", { refreshToken });
export const signOutUser = (refreshToken) => api.post("/auth/signout", { refreshToken });
export const issueGuestToken = (guestId) => api.post("/auth/guest", guestId ? { guestId } : {});
export const getAuthMe = () => api.get("/auth/me");
export const requestPasswordReset = (payload) => api.post("/auth/forgot-password", payload);
export const resetPassword = (payload) => api.post("/auth/reset-password", payload);
export const getAccountDashboard = () => api.get("/auth/dashboard");
export const recordBotArcadeResult = (payload) => api.post("/auth/arcade-bot-result", payload);
export const clearAccountHistory = () => api.post("/auth/clear-history");
export const deleteAccount = () => api.delete("/auth/account");

// Admin Panel
function adminConfig(params) {
  const panelToken = getStoredAdminPanelToken();
  return {
    ...(params ? { params } : {}),
    ...(panelToken ? { headers: { "x-admin-panel-token": panelToken } } : {}),
  };
}

export const adminLoginWithSecret = (secret) => api.post("/admin/login", { secret });
export const adminElevateAccount = (secret) => api.post("/admin/elevate", { secret });
export const getAdminMe = () => api.get("/admin/me", adminConfig());
export const getAdminOverview = (days = 14) => api.get("/admin/overview", adminConfig({ days }));
export const getAdminUsers = (params = {}) => api.get("/admin/users", adminConfig(params));
export const getAdminUserDetail = (userId) => api.get(`/admin/users/${userId}`, adminConfig());
export const updateAdminUser = (userId, payload) =>
  api.patch(`/admin/users/${userId}`, payload, adminConfig());
export const deleteAdminUser = (userId) => api.delete(`/admin/users/${userId}`, adminConfig());
export const getAdminRooms = (params = {}) => api.get("/admin/rooms", adminConfig(params));
export const toggleAdminRoomLock = (roomId, locked) =>
  api.post(`/admin/rooms/${roomId}/lock`, { locked }, adminConfig());
export const extendAdminRoom = (roomId, hours) =>
  api.post(`/admin/rooms/${roomId}/extend`, { hours }, adminConfig());
export const burnAdminRoom = (roomId) => api.delete(`/admin/rooms/${roomId}`, adminConfig());
export const getAdminMessages = (params = {}) => api.get("/admin/messages", adminConfig(params));
export const moderateAdminMessage = (messageId, action) =>
  api.post(`/admin/messages/${messageId}/moderate`, { action }, adminConfig());
export const getAdminArcade = (params = {}) => api.get("/admin/arcade", adminConfig(params));
export const closeAdminArcadeTable = (code) =>
  api.delete(`/admin/arcade/tables/${code}`, adminConfig());
export const getAdminEvents = (params = {}) => api.get("/admin/events", adminConfig(params));
export const getAdminTokens = () => api.get("/admin/tokens", adminConfig());
export const revokeAdminToken = (tokenId) => api.delete(`/admin/tokens/${tokenId}`, adminConfig());
export const runAdminCleanup = () => api.post("/admin/maintenance/cleanup", {}, adminConfig());
export const purgeAdminEvents = (days = 30) =>
  api.post("/admin/maintenance/purge-events", { days }, adminConfig());
export const exportAdminData = () => api.get("/admin/export", adminConfig());

export default api;
