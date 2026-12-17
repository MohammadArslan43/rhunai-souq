import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AuthUser,
  clearAuthSession,
  fetchCurrentUser,
  getStoredToken,
  saveAuthSession,
  signOutFromFirebase,
} from '@/features/auth/authService';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  initializing: boolean;
  setSession: (token: string, user: AuthUser) => Promise<void>;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      const storedToken = await getStoredToken();
      if (!active) return;

      if (!storedToken) {
        setInitializing(false);
        return;
      }

      const { user: liveUser, unauthorized } = await fetchCurrentUser(storedToken);
      if (!active) return;

      if (unauthorized || !liveUser) {
        await clearAuthSession();
        setToken(null);
        setUser(null);
      } else {
        setToken(storedToken);
        setUser(liveUser);
      }
      setInitializing(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const setSession = useCallback(async (nextToken: string, nextUser: AuthUser) => {
    await saveAuthSession(nextToken);
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!token) return;
    const { user: latest, unauthorized } = await fetchCurrentUser(token);
    if (unauthorized) {
      await clearAuthSession();
      setToken(null);
      setUser(null);
      return;
    }
    if (latest) {
      setUser(latest);
    }
  }, [token]);

  const signOut = useCallback(async () => {
    await signOutFromFirebase();
    await clearAuthSession();
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, token, initializing, setSession, refreshProfile, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
