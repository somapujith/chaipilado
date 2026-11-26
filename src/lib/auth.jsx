import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const AuthContext = createContext(null);

/** Provides the signed-in creator (or null). `loading` is true until the first /api/me check finishes. */
export function AuthProvider({ children }) {
  const [creator, setCreator] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const { creator } = await api.auth.session();
      setCreator(creator);
      return creator;
    } catch {
      setCreator(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const signup = useCallback(async (payload) => {
    const { creator } = await api.auth.signup(payload);
    setCreator(creator);
    return creator;
  }, []);
  const login = useCallback(async (payload) => {
    const { creator } = await api.auth.login(payload);
    setCreator(creator);
    return creator;
  }, []);
  const logout = useCallback(async () => {
    try { await api.auth.logout(); } finally { setCreator(null); }
  }, []);
  const updateProfile = useCallback(async (patch) => {
    const { creator } = await api.me.update(patch);
    setCreator(creator);
    return creator;
  }, []);

  const value = useMemo(
    () => ({ creator, loading, signedIn: !!creator, refresh, signup, login, logout, updateProfile, setCreator }),
    [creator, loading, refresh, signup, login, logout, updateProfile],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
