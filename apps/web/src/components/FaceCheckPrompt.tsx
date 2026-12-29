'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ScanFace } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { FACE_REQUIRED_EVENT } from '@/lib/api';

// Shown when a purchase, transfer or withdrawal is refused because face
// verification isn't done. Verification happens on its own screen, never in
// the middle of a payment.
export function FaceCheckPrompt() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(FACE_REQUIRED_EVENT, show);
    return () => window.removeEventListener(FACE_REQUIRED_EVENT, show);
  }, []);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] bg-black/60 flex items-center justify-center px-5">
      <div className="w-full max-w-sm bg-surface rounded-2xl p-6 flex flex-col items-center gap-3 text-center">
        <ScanFace size={40} className="text-brand-blue" />
        <h2 className="text-ink font-bold text-lg">Complete face verification</h2>
        <p className="text-ink-muted text-sm">
          Face verification is needed to buy, transfer or withdraw. You can still add money, save and use Ajo.
        </p>
        <Button fullWidth onClick={() => { setOpen(false); router.push('/face-setup'); }}>Verify now</Button>
        <button onClick={() => setOpen(false)} className="text-sm text-ink-muted underline">Not now</button>
      </div>
    </div>
  );
}
