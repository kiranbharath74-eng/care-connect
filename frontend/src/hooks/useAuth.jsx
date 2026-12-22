import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest, getStoredToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const cached = localStorage.getItem('cc_user') || sessionStorage.getItem('cc_user');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(Boolean(getStoredToken()));
  const [lowDataMode, setLowDataMode] = useState(
    () => localStorage.getItem('cc_low_data') === 'true'
  );

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    apiRequest('/auth/me')
      .then((freshUser) => {
        setUser(freshUser);
        const store = localStorage.getItem('cc_token') ? localStorage : sessionStorage;
        store.setItem('cc_user', JSON.stringify(freshUser));
      })
      .catch(() => {
        logout();
      })
      .finally(() => setLoading(false));
  }, []);

  const login = (token, userData, rememberMe = true) => {
    localStorage.removeItem('cc_token');
    localStorage.removeItem('cc_user');
    sessionStorage.removeItem('cc_token');
    sessionStorage.removeItem('cc_user');

    const store = rememberMe ? localStorage : sessionStorage;
    store.setItem('cc_token', token);
    store.setItem('cc_user', JSON.stringify(userData));
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem('cc_token');
    localStorage.removeItem('cc_user');
    sessionStorage.removeItem('cc_token');
    sessionStorage.removeItem('cc_user');
    setUser(null);
  };

  const toggleLowDataMode = (nextValue) => {
    const resolved = typeof nextValue === 'boolean' ? nextValue : !lowDataMode;
    setLowDataMode(resolved);
    localStorage.setItem('cc_low_data', String(resolved));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        login,
        logout,
        lowDataMode,
        toggleLowDataMode,
        isAuthenticated: Boolean(user && getStoredToken()),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
