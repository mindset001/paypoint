'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { securityApi } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { getErrorMessage } from '@/lib/utils';

const GRACE_DAYS = 7;

export default function DeleteAccountPage() {
  const router = useRouter();
  const { user, setUser } = useAuthStore();
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [loading, setLoading] = useState(false);

  const scheduledFor = user?.deletion?.scheduledFor ? new Date(user.deletion.scheduledFor) : null;

  const requestDeletion = async () => {
    setLoading(true);
    try {
      const res = await securityApi.deleteAccount({ password: password || undefined, pin: pin || undefined });
      const when: string = res.data?.data?.scheduledFor;
      if (user) setUser({ ...user, deletion: { requestedAt: new Date().toISOString(), scheduledFor: when } });
      toast.success('Account deletion scheduled');
      setPassword(''); setPin(''); setConfirmText('');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const cancelDeletion = async () => {
    setLoading(true);
    try {
      await securityApi.cancelDeleteAccount();
      if (user) setUser({ ...user, deletion: undefined });
      toast.success('Deletion cancelled — your account is safe');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="bg-gradient-to-b from-brand-dark to-brand-navy px-6 pt-14 md:pt-8 pb-6">
        <button onClick={() => router.back()} className="text-white mb-4">
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-white text-xl font-bold">Delete Account</h1>
        <p className="text-blue-300 text-sm mt-1">Permanently remove your Paycen account</p>
      </div>

      <div className="px-4 py-5 flex flex-col gap-4">
        {scheduledFor ? (
          <div className="bg-surface rounded-2xl p-5 border border-red-300 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-red-500 font-semibold">
              <AlertTriangle size={18} /> Deletion scheduled
            </div>
            <p className="text-sm text-ink-muted">
              Your account will be permanently deleted on{' '}
              <strong className="text-ink">{scheduledFor.toLocaleDateString('en-NG', { dateStyle: 'long' })}</strong>.
              Until then you can change your mind.
            </p>
            <Button onClick={cancelDeletion} loading={loading} fullWidth>Keep my account</Button>
          </div>
        ) : (
          <div className="bg-surface rounded-2xl p-5 border border-line flex flex-col gap-4">
            <div className="text-sm text-ink-muted flex flex-col gap-2">
              <p>
                Your account is deleted <strong className="text-ink">{GRACE_DAYS} days</strong> after you confirm. During
                that time you can cancel from this page.
              </p>
              <p>When it happens we erase your name, email, phone number, identity (BVN/NIN) details, saved bank accounts and notifications.</p>
              <p>
                Transaction records are kept in anonymized form, as Nigerian financial regulation requires. Your wallet
                must be empty, with no active savings lock or unfinished Ajo plan.
              </p>
            </div>
            <Input
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your account password"
              autoComplete="current-password"
            />
            <Input
              label="Transaction PIN (only if you sign in with Google or Apple)"
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
            />
            <Input
              label='Type "DELETE" to confirm'
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
            />
            <Button
              variant="danger"
              fullWidth
              loading={loading}
              disabled={confirmText !== 'DELETE' || (!password && !pin)}
              onClick={requestDeletion}
            >
              Delete my account
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
