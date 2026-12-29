'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { FaceVerifyCard, SelfieInput } from '@/components/FaceCheck';
import { useAuth } from '@/hooks/useAuth';
import { useFaceStatus } from '@/hooks/useFaceStatus';
import { skipFaceSetup } from '@/lib/faceSkip';
import { profileApi } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { getErrorMessage } from '@/lib/utils';
import { cn } from '@/lib/cn';

// First-time setup: the NIN (or BVN) and a selfie that matches its photo.
function IdentityAndFace({ onDone }: { onDone: () => void }) {
  const setUser = useAuthStore((s) => s.setUser);
  const [kind, setKind] = useState<'nin' | 'bvn'>('nin');
  const [number, setNumber] = useState('');
  const [selfie, setSelfie] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    try {
      const { data } = await profileApi.submitKyc({ [kind]: number, selfie: selfie ?? undefined });
      setUser(data.data);
      toast.success(data.message || 'Verified');
      onDone();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setSelfie(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-surface rounded-2xl p-5 border border-line flex flex-col gap-4">
      <div className="flex bg-surface-2 rounded-xl p-1">
        {(['nin', 'bvn'] as const).map((k) => (
          <button key={k} onClick={() => { setKind(k); setNumber(''); }}
            className={cn('flex-1 py-2 rounded-lg text-sm font-bold', kind === k ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted')}>
            {k.toUpperCase()}
          </button>
        ))}
      </div>
      <input
        type="tel" inputMode="numeric" maxLength={11} value={number} placeholder={`Enter your 11-digit ${kind.toUpperCase()}`}
        onChange={(e) => setNumber(e.target.value.replace(/\D/g, '').slice(0, 11))}
        className="w-full border border-line bg-surface rounded-xl px-4 py-3 text-lg font-mono tracking-widest text-ink focus:outline-none focus:ring-2 focus:ring-brand-blue"
      />
      <SelfieInput value={selfie} onChange={setSelfie} />
      <Button fullWidth loading={loading} disabled={number.length !== 11 || !selfie} onClick={submit}>
        Verify my identity
      </Button>
      <p className="text-xs text-ink-muted text-center">Your selfie is matched to the photo on your {kind.toUpperCase()} and is not stored. Each {kind.toUpperCase()} can be used on one account only.</p>
    </div>
  );
}

export default function FaceSetupPage() {
  const router = useRouter();
  const { logout } = useAuth();
  const { status, reload } = useFaceStatus();

  // Nothing to do if it's already done or switched off.
  useEffect(() => {
    if (status && (status.verified || !status.enabled)) router.replace('/home');
  }, [status, router]);

  const done = () => { reload(); router.replace('/home'); };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-gray-500 text-sm text-center">
        Verify your identity with a selfie. It keeps your account and money safe, and lets us make sure one person has one account.
      </p>
      {status?.canVerify
        ? <FaceVerifyCard title="Take a selfie to finish" onDone={done} />
        : <IdentityAndFace onDone={done} />}
      <div className="flex flex-col items-center gap-1">
        <button
          onClick={() => { skipFaceSetup(); router.replace('/home'); }}
          className="text-sm font-semibold text-gray-600 underline"
        >
          Do this later
        </button>
        <p className="text-xs text-gray-400 text-center">
          You can add money, save and use Ajo now. Buying, transfers and withdrawals unlock once this is done.
        </p>
      </div>
      <button onClick={logout} className="text-sm text-gray-400 underline">Sign out</button>
    </div>
  );
}
