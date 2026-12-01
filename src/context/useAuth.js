import { createContext, useContext } from "react";

export const AuthContext = createContext({
  user: null,
  token: "",
  setSession: () => {},
  signOut: () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}
