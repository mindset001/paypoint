'use client';
import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth.store';
import { authApi } from '@/lib/api';
import type { User } from '@/types';
import toast from 'react-hot-toast';
import { disableBiometricPay } from '@/lib/biometrics';

export const useAuth = () => {
  const { user, isAuthenticated, setAuth, setUser, clearAuth } = useAuthStore();
  const router = useRouter();

  const startSession = useCallback((payload: { user: User; accessToken: string; refreshToken: string }) => {
    setAuth(payload.user, payload.accessToken, payload.refreshToken);
    localStorage.setItem('accessToken', payload.accessToken);
    localStorage.setItem('refreshToken', payload.refreshToken);
    return payload.user;
  }, [setAuth]);

  // Staff get no session from the password alone: the API emails a code first
  // (requiresCode) and verifyStaffCode finishes the sign-in.
  const login = useCallback(async (identifier: string, password: string) => {
    const { data } = await authApi.login(identifier, password);
    if (data.data.requiresCode) return { requiresCode: true as const };
    return { requiresCode: false as const, user: startSession(data.data) };
  }, [startSession]);

  const verifyStaffCode = useCallback(async (identifier: string, code: string) => {
    const { data } = await authApi.verifyStaffLogin(identifier, code);
    return startSession(data.data);
  }, [startSession]);

  // Verifying the emailed code signs the user in, same as a password would.
  const loginWithOtp = useCallback(async (identifier: string, code: string) => {
    const { data } = await authApi.verifyOtp(identifier, code);
    const { user: u, accessToken, refreshToken, needsPin } = data.data;
    setAuth(u, accessToken, refreshToken);
    localStorage.setItem('accessToken', accessToken);
    localStorage.setItem('refreshToken', refreshToken);
    return { user: u, needsPin: needsPin as boolean | undefined };
  }, [setAuth]);

  const loginWithGoogle = useCallback(async (idToken: string) => {
    const { data } = await authApi.google(idToken);
    const { user: u, accessToken, refreshToken } = data.data;
    setAuth(u, accessToken, refreshToken);
    localStorage.setItem('accessToken', accessToken);
    localStorage.setItem('refreshToken', refreshToken);
    return u;
  }, [setAuth]);

  const loginWithApple = useCallback(async (idToken: string, fullName?: { givenName?: string | null; familyName?: string | null }) => {
    const { data } = await authApi.apple(idToken, fullName);
    const { user: u, accessToken, refreshToken } = data.data;
    setAuth(u, accessToken, refreshToken);
    localStorage.setItem('accessToken', accessToken);
    localStorage.setItem('refreshToken', refreshToken);
    return u;
  }, [setAuth]);

  const logout = useCallback(async () => {
    try { await authApi.logout(); } catch {}
    await disableBiometricPay(user?.id);
    clearAuth();
    localStorage.clear();
    router.push('/login');
  }, [clearAuth, router, user?.id]);

  const fetchMe = useCallback(async () => {
    const { data } = await authApi.me();
    setUser(data.data.user);
    return data.data.user;
  }, [setUser]);

  return { user, isAuthenticated, login, verifyStaffCode, loginWithOtp, loginWithGoogle, loginWithApple, logout, fetchMe };
};
