import { useCallback, useState } from "react";
import { AUTH_TOKEN_KEY, AUTH_USER_KEY, getStoredAuthToken } from "../services/api";
import { AuthContext } from "./useAuth";

function readInitialUser() {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => getStoredAuthToken());
  const [user, setUser] = useState(readInitialUser);

  const setSession = useCallback((nextToken, nextUser) => {
    setToken(nextToken || "");
    setUser(nextUser || null);
    try {
      if (nextToken && nextUser) {
        localStorage.setItem(AUTH_TOKEN_KEY, nextToken);
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(nextUser));
      } else {
        localStorage.removeItem(AUTH_TOKEN_KEY);
        localStorage.removeItem(AUTH_USER_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const signOut = useCallback(() => {
    setSession("", null);
  }, [setSession]);

  return (
    <AuthContext.Provider value={{ user, token, setSession, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};
