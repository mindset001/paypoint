'use client';
import { useEffect, useRef, useState, KeyboardEvent } from 'react';
import { Fingerprint } from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { isPayEnabled, readPinWithBiometric } from '@/lib/biometrics';
import { cn } from '@/lib/cn';

interface PinInputProps {
  length?: number;
  onComplete: (pin: string) => void;
  error?: string;
  label?: string;
  // Offer fingerprint / Face ID in place of typing (transaction PIN only).
  biometric?: boolean;
}

export function PinInput({ length = 4, onComplete, error, label, biometric }: PinInputProps) {
  const [values, setValues] = useState<string[]>(Array(length).fill(''));
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  const userId = useAuthStore((s) => s.user?.id);
  const [canScan, setCanScan] = useState(false);
  const scanning = useRef(false);

  useEffect(() => {
    setCanScan(!!biometric && !!userId && isPayEnabled(userId));
  }, [biometric, userId]);

  const scan = async () => {
    if (!userId || scanning.current) return;
    scanning.current = true;
    const pin = await readPinWithBiometric(userId);
    scanning.current = false;
    if (pin) onComplete(pin);
  };

  const handleChange = (idx: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const newValues = [...values];
    newValues[idx] = value.slice(-1);
    setValues(newValues);
    if (value && idx < length - 1) refs.current[idx + 1]?.focus();
    if (newValues.every((v) => v !== '')) onComplete(newValues.join(''));
  };

  const handleKeyDown = (idx: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !values[idx] && idx > 0) {
      refs.current[idx - 1]?.focus();
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {label && <label className="text-sm font-medium text-gray-700">{label}</label>}
      <div className="flex gap-3 justify-center">
        {values.map((v, i) => (
          <input
            key={i}
            ref={(el) => { refs.current[i] = el; }}
            type="password"
            inputMode="numeric"
            maxLength={1}
            value={v}
            onChange={(e) => handleChange(i, e.target.value)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            className={cn(
              'w-12 h-14 text-center text-xl font-bold border-2 rounded-xl outline-none transition-all',
              'focus:border-brand-blue focus:ring-2 focus:ring-blue-100',
              v ? 'border-brand-blue bg-blue-50' : 'border-gray-200 bg-white',
              error && 'border-red-400'
            )}
          />
        ))}
      </div>
      {canScan && (
        <button type="button" onClick={scan} className="mt-2 mx-auto flex items-center gap-2 text-sm font-semibold text-brand-blue">
          <Fingerprint size={20} /> Use fingerprint / Face ID
        </button>
      )}
      {error && <p className="text-xs text-red-500 text-center">{error}</p>}
    </div>
  );
}
