'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Fingerprint } from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/Button';
import { isLockEnabled, verifyBiometric } from '@/lib/biometrics';

// Re-lock after the app has been in the background this long.
const RELOCK_AFTER_MS = 60 * 1000;

export function BiometricLock() {
  const { user, isAuthenticated, _hasHydrated } = useAuthStore();
  const { logout } = useAuth();
  const [locked, setLocked] = useState(false);
  const checked = useRef(false);
  const prompting = useRef(false);
  const userId = isAuthenticated ? user?.id : undefined;

  const unlock = useCallback(async () => {
    if (prompting.current) return;
    prompting.current = true;
    if (await verifyBiometric('Unlock Paycen')) setLocked(false);
    prompting.current = false;
  }, []);

  // Cold start with an existing session: lock once. A fresh password login in
  // this same run is not locked again.
  useEffect(() => {
    if (!_hasHydrated || checked.current) return;
    checked.current = true;
    if (userId && isLockEnabled(userId)) {
      setLocked(true);
      unlock();
    }
  }, [_hasHydrated, userId, unlock]);

  useEffect(() => {
    if (!userId) {
      setLocked(false);
      return;
    }
    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
      } else if (hiddenAt && Date.now() - hiddenAt > RELOCK_AFTER_MS && isLockEnabled(userId)) {
        setLocked(true);
        unlock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [userId, unlock]);

  if (!locked || !userId) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-brand-dark flex flex-col items-center justify-center gap-5 px-8 text-center">
      <Fingerprint size={64} className="text-brand-blue" />
      <h1 className="text-white text-xl font-bold">Paycen is locked</h1>
      <Button fullWidth onClick={unlock}>Unlock</Button>
      <button onClick={logout} className="text-sm text-white/60 underline">Sign in with password instead</button>
    </div>
  );
}
