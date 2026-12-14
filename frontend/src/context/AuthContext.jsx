import { createContext, useCallback, useEffect, useMemo, useState } from "react";
import { getCurrentUser, login, register } from "../services/auth.service";
import { getToken, setToken } from "../services/api";
import { disconnectSocket } from "../services/socket.service";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getToken()));

  useEffect(() => {
    if (!getToken()) {
      return;
    }

    let cancelled = false;

    getCurrentUser()
      .then((response) => {
        if (!cancelled) {
          setUser(response.user);
        }
      })
      .catch((error) => {
        // On ne déconnecte que si le jeton est réellement refusé (pas sur une coupure réseau).
        if (error.status === 401) {
          setToken(null);
          disconnectSocket();
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async (payload) => {
    const response = await login(payload);
    disconnectSocket();
    setToken(response.token);
    setUser(response.user);
    return response.user;
  }, []);

  const signUp = useCallback(async (payload) => {
    const response = await register(payload);
    disconnectSocket();
    setToken(response.token);
    setUser(response.user);
    return response.user;
  }, []);

  const signOut = useCallback(() => {
    setToken(null);
    disconnectSocket();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      signIn,
      signUp,
      signOut,
      setUser
    }),
    [loading, user, signIn, signUp, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
