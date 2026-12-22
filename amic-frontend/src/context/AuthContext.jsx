/* eslint-disable react-refresh/only-export-components */

import { createContext, useContext, useState, useEffect } from "react";
import { getCurrentAdmin, logout as logoutApi } from "../api/authApi";
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCurrentAdmin()
      .then(setAdmin)
      .catch(() => setAdmin(null))
      .finally(() => setLoading(false));
  }, []);

  const setAuth = (adminData) => {
    setAdmin(adminData);
  };

  const logout = async () => {
    try {
      await logoutApi();
    } finally {
      setAdmin(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{ admin, setAuth, logout, isAuthenticated: !!admin, loading }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth doit être utilisé à l'intérieur d'un <AuthProvider>",
    );
  }

  return context;
}
