'use client';
import { useEffect, useState } from 'react';
import { Fingerprint } from 'lucide-react';
import toast from 'react-hot-toast';
import { PinInput } from '@/components/ui/PinInput';
import { securityApi } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { getErrorMessage } from '@/lib/utils';
import {
  isBiometricSupported, isLockEnabled, isPayEnabled, setLockEnabled,
  enableBiometricPay, disableBiometricPay, verifyBiometric, PAY_DISABLED_EVENT,
} from '@/lib/biometrics';

function Toggle({ label, hint, on, onClick }: { label: string; hint: string; on: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} role="switch" aria-checked={on} className="flex items-center gap-3 text-left">
      <span className="flex-1">
        <span className="block text-sm font-medium text-ink">{label}</span>
        <span className="block text-xs text-ink-muted">{hint}</span>
      </span>
      <span className={`w-11 h-6 rounded-full p-0.5 transition-colors ${on ? 'bg-brand-blue' : 'bg-line'}`}>
        <span className={`block w-5 h-5 rounded-full bg-white transition-transform ${on ? 'translate-x-5' : ''}`} />
      </span>
    </button>
  );
}

export function BiometricSettings() {
  const userId = useAuthStore((s) => s.user?.id);
  const [supported, setSupported] = useState(false);
  const [lock, setLock] = useState(false);
  const [pay, setPay] = useState(false);
  const [askPin, setAskPin] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!userId) return;
    isBiometricSupported().then(setSupported);
    setLock(isLockEnabled(userId));
    setPay(isPayEnabled(userId));
  }, [userId]);

  useEffect(() => {
    const off = () => setPay(false);
    window.addEventListener(PAY_DISABLED_EVENT, off);
    return () => window.removeEventListener(PAY_DISABLED_EVENT, off);
  }, []);

  if (!supported || !userId) return null;

  const toggleLock = async () => {
    // Scan both ways, so someone holding an unlocked phone can't switch it off.
    if (!(await verifyBiometric(lock ? 'Turn off app lock' : 'Turn on app lock'))) return;
    setLockEnabled(userId, !lock);
    setLock(!lock);
  };

  const togglePay = async () => {
    if (pay) {
      await disableBiometricPay(userId);
      setPay(false);
    } else {
      setAskPin(!askPin);
    }
  };

  const confirmPin = async (pin: string) => {
    try {
      await securityApi.verifyPin(pin);
      await enableBiometricPay(userId, pin);
      setPay(true);
      setAskPin(false);
      toast.success('Fingerprint payments turned on');
    } catch (err) {
      toast.error(getErrorMessage(err));
      setAttempt((n) => n + 1); // clear the PIN boxes
    }
  };

  return (
    <div className="bg-surface rounded-2xl p-5 border border-line flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Fingerprint size={18} className="text-brand-blue" />
        <h2 className="font-semibold text-ink">Fingerprint / Face ID</h2>
      </div>
      <Toggle label="Unlock app" hint="Ask for a scan when you open Paycen" on={lock} onClick={toggleLock} />
      <Toggle label="Confirm payments" hint="Use a scan instead of typing your PIN" on={pay} onClick={togglePay} />
      {askPin && <PinInput key={attempt} length={4} onComplete={confirmPin} label="Enter your Transaction PIN" />}
    </div>
  );
}
