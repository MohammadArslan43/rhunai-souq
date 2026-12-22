import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AuthUser,
  clearAuthSession,
  fetchCurrentUser,
  getStoredToken,
  restoreFirebaseBackendSession,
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

      if (storedToken) {
        let result = await fetchCurrentUser(storedToken);
        if (!active) return;

        // If backend was waking up or network had a brief blip, retry once before giving up.
        if (!result.user && !result.unauthorized) {
          await new Promise((r) => setTimeout(r, 1200));
          if (!active) return;
          result = await fetchCurrentUser(storedToken);
          if (!active) return;
        }

        if (result.user) {
          setToken(storedToken);
          setUser(result.user);
          setInitializing(false);
          return;
        }

        if (!result.unauthorized) {
          // Keep the stored token when offline/unreachable instead of wiping session.
          setToken(storedToken);
          setInitializing(false);
          return;
        }
      }

      // If no backend token or token returned 401, try restoring via persisted Firebase Auth session.
      const restored = await restoreFirebaseBackendSession();
      if (!active) return;

      if (restored.ok && restored.token && restored.user) {
        await saveAuthSession(restored.token);
        setToken(restored.token);
        setUser(restored.user);
      } else {
        await clearAuthSession();
        setToken(null);
        setUser(null);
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
