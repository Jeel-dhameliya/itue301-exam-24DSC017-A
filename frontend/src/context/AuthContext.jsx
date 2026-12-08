import { createContext, useCallback, useContext, useState } from 'react';

export const AUTH_STORAGE_KEY = 'medislot_auth';

const AuthContext = createContext(null);

function readStoredAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return { user: null, token: null, role: null };
    const parsed = JSON.parse(raw);
    return {
      user: parsed.user || null,
      token: parsed.token || null,
      role: parsed.role || null,
    };
  } catch {
    return { user: null, token: null, role: null };
  }
}

export function AuthProvider({ children }) {
  const [authState, setAuthState] = useState(readStoredAuth);

  const login = useCallback(({ user, token, role }) => {
    const nextState = {
      user: user || null,
      token: token || null,
      role: role || user?.role || null,
    };
    setAuthState(nextState);
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, []);

  const logout = useCallback(() => {
    setAuthState({ user: null, token: null, role: null });
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const value = {
    user: authState.user,
    token: authState.token,
    role: authState.role,
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return context;
}

export default AuthContext;
