import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from '@/types';
import { forgetOtherAccounts } from '@/lib/biometrics';

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  _hasHydrated: boolean;
  setAuth: (user: User, accessToken: string, refreshToken: string) => void;
  setUser: (user: User) => void;
  clearAuth: () => void;
  setHasHydrated: (v: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      _hasHydrated: false,
      setAuth: (user, accessToken, refreshToken) => {
        forgetOtherAccounts(user.id);
        set({ user, accessToken, refreshToken, isAuthenticated: true });
      },
      setUser: (user) => set({ user }),
      clearAuth: () =>
        set({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false }),
      setHasHydrated: (v) => set({ _hasHydrated: v }),
    }),
    {
      name: 'paycen-auth',
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
        // Only seed storage that has no tokens. The API replaces them on every
        // refresh, so the copy saved at login goes stale and must not win.
        if (state?.accessToken && !localStorage.getItem('refreshToken')) {
          localStorage.setItem('accessToken', state.accessToken);
          localStorage.setItem('refreshToken', state.refreshToken || '');
        }
      },
    }
  )
);
