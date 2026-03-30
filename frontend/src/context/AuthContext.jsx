import { createContext, useEffect, useMemo, useState } from "react";
import { getCurrentUser, login, register } from "../services/auth.service";
import { disconnectSocket } from "../services/socket.service";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("archer_token");

    if (!token) {
      setLoading(false);
      return;
    }

    getCurrentUser()
      .then((response) => {
        setUser(response.user);
      })
      .catch(() => {
        localStorage.removeItem("archer_token");
        disconnectSocket();
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      async signIn(payload) {
        const response = await login(payload);
        localStorage.setItem("archer_token", response.token);
        setUser(response.user);
        return response.user;
      },
      async signUp(payload) {
        const response = await register(payload);
        localStorage.setItem("archer_token", response.token);
        setUser(response.user);
        return response.user;
      },
      signOut() {
        localStorage.removeItem("archer_token");
        disconnectSocket();
        setUser(null);
      },
      setUser
    }),
    [loading, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
