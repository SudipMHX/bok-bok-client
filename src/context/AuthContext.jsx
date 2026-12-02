import { useCallback, useEffect, useState } from "react";
import {
  AUTH_TOKEN_KEY,
  AUTH_USER_KEY,
  GUEST_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  getAuthMe,
  getStoredAuthToken,
  getStoredGuestToken,
  getStoredRefreshToken,
  issueGuestToken,
  refreshAuthSession,
  signOutUser,
} from "../services/api";
import { AuthContext } from "./useAuth";

function readInitialUser() {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function decodeJwtExpMs(jwtToken) {
  if (typeof jwtToken !== "string") return null;
  const parts = jwtToken.split(".");
  if (parts.length !== 3) return null;
  try {
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const json = JSON.parse(atob(padded));
    return typeof json?.exp === "number" ? json.exp * 1000 : null;
  } catch {
    return null;
  }
}

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => getStoredAuthToken());
  const [refreshToken, setRefreshToken] = useState(() =>
    typeof getStoredRefreshToken === "function" ? getStoredRefreshToken() : ""
  );
  const [guestToken, setGuestToken] = useState(() =>
    typeof getStoredGuestToken === "function" ? getStoredGuestToken() : ""
  );
  const [user, setUser] = useState(readInitialUser);

  const setSession = useCallback((nextToken, nextUser, nextRefreshToken = undefined) => {
    setToken(nextToken || "");
    setUser(nextUser || null);
    if (nextRefreshToken !== undefined) {
      setRefreshToken(nextRefreshToken || "");
    } else if (!nextToken) {
      setRefreshToken("");
    }
    try {
      if (nextToken && nextUser) {
        localStorage.setItem(AUTH_TOKEN_KEY, nextToken);
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(nextUser));
        if (nextRefreshToken) {
          localStorage.setItem(REFRESH_TOKEN_KEY || "bokbok_refresh_token", nextRefreshToken);
        }
      } else {
        localStorage.removeItem(AUTH_TOKEN_KEY);
        localStorage.removeItem(REFRESH_TOKEN_KEY || "bokbok_refresh_token");
        localStorage.removeItem(AUTH_USER_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const signOut = useCallback(() => {
    const currentRefresh =
      refreshToken ||
      (typeof getStoredRefreshToken === "function" ? getStoredRefreshToken() : "");
    if (currentRefresh && typeof signOutUser === "function") {
      Promise.resolve(signOutUser(currentRefresh)).catch(() => {});
    }
    setSession("", null, "");
  }, [refreshToken, setSession]);

  // Keep React state synced with Axios background JWT refresh
  useEffect(() => {
    const onSessionUpdated = (e) => {
      const detail = e?.detail || {};
      setToken(detail.token || "");
      setRefreshToken(detail.refreshToken || "");
      setUser(detail.user || null);
    };
    window.addEventListener("bokbok:session-updated", onSessionUpdated);
    return () => window.removeEventListener("bokbok:session-updated", onSessionUpdated);
  }, []);

  // Hydrate missing `role` (or clear invalid stale tokens)
  useEffect(() => {
    if (!token || !user || user.role || typeof getAuthMe !== "function") return;
    let active = true;
    Promise.resolve(getAuthMe())
      .then((res) => {
        if (!active) return;
        const freshUser = res?.data?.data?.user;
        if (freshUser) {
          setUser(freshUser);
          try {
            localStorage.setItem(AUTH_USER_KEY, JSON.stringify(freshUser));
          } catch {
            // ignore
          }
        }
      })
      .catch((err) => {
        if (!active) return;
        if (err?.response?.status === 401) {
          setSession("", null, "");
        }
      });
    return () => {
      active = false;
    };
  }, [token, user, setSession]);

  // Proactively refresh active JWT 60s before expiry so REST and Socket.IO stay authenticated
  useEffect(() => {
    if (!token || !refreshToken || typeof refreshAuthSession !== "function") return undefined;
    const expMs = decodeJwtExpMs(token);
    if (!expMs) return undefined;

    const delayMs = Math.max(1000, expMs - Date.now() - 60_000);
    let cancelled = false;
    const timer = setTimeout(() => {
      Promise.resolve(refreshAuthSession(refreshToken))
        .then((res) => {
          if (cancelled) return;
          const payload = res?.data?.data;
          if (payload?.token && payload?.user) {
            setSession(payload.token, payload.user, payload.refreshToken || refreshToken);
          }
        })
        .catch((err) => {
          if (cancelled) return;
          if (err?.response?.status === 401 || err?.response?.status === 403) {
            setSession("", null, "");
          }
        });
    }, delayMs);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [token, refreshToken, setSession]);

  // Ensure every unauthenticated visitor also holds an active scoped guest JWT
  useEffect(() => {
    if (token || typeof issueGuestToken !== "function") return undefined;
    const expMs = decodeJwtExpMs(guestToken);
    if (expMs && expMs > Date.now() + 60_000) return undefined;

    let cancelled = false;
    Promise.resolve(issueGuestToken())
      .then((res) => {
        if (cancelled) return;
        const nextGuestTok = res?.data?.data?.token;
        if (nextGuestTok) {
          setGuestToken(nextGuestTok);
          try {
            sessionStorage.setItem(GUEST_TOKEN_KEY || "bokbok_guest_token", nextGuestTok);
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [token, guestToken]);

  return (
    <AuthContext.Provider value={{ user, token, refreshToken, guestToken, setSession, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};
