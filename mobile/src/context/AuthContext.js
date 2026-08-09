import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { USERNAME_MAX_LENGTH } from '../config';

/**
 * Dummy username-based auth.
 *
 * There is no password, no token and no server-side account: the username is a
 * display identity only. It is persisted so a reload keeps you signed in, which
 * also makes the "history survives a refresh" requirement observable without
 * retyping a name every time.
 */

const STORAGE_KEY = 'chat.username';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [username, setUsername] = useState(null);
  // Blocks the first render until we know whether a saved session exists,
  // otherwise the login screen flashes for anyone already signed in.
  const [isRestoring, setIsRestoring] = useState(true);

  useEffect(() => {
    let cancelled = false;

    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (!cancelled && saved) setUsername(saved);
      })
      .catch(() => {
        // A storage read failure just means "not signed in" — never fatal.
      })
      .finally(() => {
        if (!cancelled) setIsRestoring(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (rawName) => {
    const trimmed = (rawName || '').trim().slice(0, USERNAME_MAX_LENGTH);
    if (!trimmed) throw new Error('Please enter a username.');

    setUsername(trimmed);
    // Persistence is a convenience; failing to save should not block sign-in.
    AsyncStorage.setItem(STORAGE_KEY, trimmed).catch(() => {});
    return trimmed;
  }, []);

  const logout = useCallback(async () => {
    setUsername(null);
    AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
  }, []);

  const value = useMemo(
    () => ({ username, isRestoring, isAuthenticated: Boolean(username), login, logout }),
    [username, isRestoring, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside an <AuthProvider>.');
  return context;
}
