import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi, setUnauthorizedHandler, tokenStore } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(tokenStore.get()));
  // Set when the session couldn't be checked for a reason other than a bad token
  // (e.g. the API is down). The token is kept so a retry can restore the session.
  const [sessionError, setSessionError] = useState('');

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  // Any 401 from the API (expired token, deleted account) logs the user out.
  useEffect(() => setUnauthorizedHandler(logout), [logout]);

  // Restore the session if a token is stored. Only a 401 means the token is bad;
  // any other failure (server down, 5xx) must not log the user out.
  const restoreSession = useCallback(async () => {
    if (!tokenStore.get()) return;
    try {
      const { user } = await authApi.me();
      setUser(user);
      setSessionError('');
    } catch (err) {
      if (err.status === 401) logout();
      else setSessionError(err.message);
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    // restoreSession() only sets state after awaiting the API.
    // oxlint-disable-next-line react/set-state-in-effect
    restoreSession();
  }, [restoreSession]);

  const handleAuth = useCallback(({ user, token }) => {
    tokenStore.set(token);
    setUser(user);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      sessionError,
      retrySession: () => {
        setLoading(true);
        return restoreSession();
      },
      logout: () => {
        setSessionError('');
        logout();
      },
      login: async (creds) => handleAuth(await authApi.login(creds)),
      register: async (data) => handleAuth(await authApi.register(data)),
    }),
    [user, loading, sessionError, restoreSession, logout, handleAuth]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
