'use client';

import { useState, useEffect, useCallback } from 'react';
import { User } from '@/types';
import { authApi } from '@/lib/api';

interface AuthState {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
}

export function useAuth(): AuthState & {
  login: (email: string) => Promise<User>;
  logout: () => Promise<void>;
} {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    if (token) {
      authApi.getMe()
        .then(setUser)
        .catch(() => {
          if (typeof window !== 'undefined') {
            localStorage.removeItem('token');
          }
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = useCallback(async (email: string): Promise<User> => {
    const { token, user } = await authApi.login(email);
    if (typeof window !== 'undefined') {
      localStorage.setItem('token', token);
    }
    setUser(user);
    return user;
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    await authApi.logout();
    setUser(null);
  }, []);

  return { 
    user, 
    loading, 
    isAuthenticated: !!user,
    login,
    logout
  };
}
