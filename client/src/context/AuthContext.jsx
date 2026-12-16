import { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest, getToken, setToken } from '../utils/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);

  async function refreshSession() {
    const token = getToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const [{ user: me }, shopSettings] = await Promise.all([
        apiRequest('/auth/me'),
        apiRequest('/settings'),
      ]);
      setUser(me);
      setSettings(shopSettings);
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshSession();
  }, []);

  async function login(email, password) {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setToken(data.token);
    setUser(data.user);
    try {
      const shopSettings = await apiRequest('/settings');
      setSettings(shopSettings);
    } catch {
      // ignore if settings fetch fails
    }
    return data.user;
  }

  function logout() {
    setToken(null);
    setUser(null);
    setSettings(null);
  }

  return (
    <AuthContext.Provider value={{ user, settings, setSettings, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
