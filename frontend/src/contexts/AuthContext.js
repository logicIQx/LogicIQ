import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { getBackendUrl } from '../lib/backendUrl';

const API = `${getBackendUrl()}/api`;
const AuthContext = createContext(null);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be inside AuthProvider');
  return ctx;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('logiciq_token'));
  const [loading, setLoading] = useState(true);

  const fetchUser = useCallback(async () => {
    if (!token) { setLoading(false); return; }
    try {
      const res = await axios.get(`${API}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUser(res.data);
    } catch {
      localStorage.removeItem('logiciq_token');
      setToken(null);
      setUser(null);
    }
    setLoading(false);
  }, [token]);

  useEffect(() => { fetchUser(); }, [fetchUser]);

  const refreshUser = useCallback(async () => {
    if (!token) return;
    try {
      const res = await axios.get(`${API}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUser(res.data);
    } catch {
      // Keep the current session if a background refresh fails.
    }
  }, [token]);

  const login = async (email, password) => {
    const res = await axios.post(`${API}/auth/login`, { email, password });
    localStorage.setItem('logiciq_token', res.data.token);
    setToken(res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };

  const register = async (name, email, password) => {
    const res = await axios.post(`${API}/auth/register`, { name, email, password });
    localStorage.setItem('logiciq_token', res.data.token);
    setToken(res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = () => {
    localStorage.removeItem('logiciq_token');
    setToken(null);
    setUser(null);
  };

  const authAxios = useCallback((method, endpoint, data, timeout = 30000) => {
    return axios({ method, url: `${API}${endpoint}`, data, headers: { Authorization: `Bearer ${token}` }, timeout });
  }, [token]);

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout, authAxios, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};
