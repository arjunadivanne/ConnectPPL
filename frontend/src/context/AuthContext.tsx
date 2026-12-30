import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { Profile } from '../types';

const TOKEN_STORAGE_KEY = 'chatjo_access_token';

interface AuthContextValue {
  profile: Profile | null;
  token: string | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (
    email: string,
    password: string,
    displayName: string,
    username: string
  ) => Promise<void>;
  signOut: () => void;
  refreshProfile: () => Promise<void>;
  setProfile: React.Dispatch<React.SetStateAction<Profile | null>>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() =>
    window.localStorage.getItem(TOKEN_STORAGE_KEY)
  );
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = useCallback(async (accessToken: string) => {
    try {
      const me = await api.getMe(accessToken);
      setProfile(me);
    } catch {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
      setToken(null);
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    fetchProfile(token).finally(() => setLoading(false));
  }, [token, fetchProfile]);

  const signIn = useCallback(async (email: string, password: string) => {
    const res = await api.login(email, password);
    window.localStorage.setItem(TOKEN_STORAGE_KEY, res.access_token);
    setToken(res.access_token);
    setProfile(res.profile);
  }, []);

  const signUp = useCallback(
    async (email: string, password: string, displayName: string, username: string) => {
      const res = await api.signup(email, password, displayName, username);
      window.localStorage.setItem(TOKEN_STORAGE_KEY, res.access_token);
      setToken(res.access_token);
      setProfile(res.profile);
    },
    []
  );

  const signOut = useCallback(() => {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setProfile(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (token) await fetchProfile(token);
  }, [token, fetchProfile]);

  return (
    <AuthContext.Provider
      value={{
        profile,
        token,
        loading,
        signIn,
        signUp,
        signOut,
        refreshProfile,
        setProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
