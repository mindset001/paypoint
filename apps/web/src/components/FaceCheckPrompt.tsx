'use client';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FaceVerifyCard } from '@/components/FaceCheck';
import { FACE_REQUIRED_EVENT } from '@/lib/api';

// Appears over whichever payment screen was refused for want of a selfie.
export function FaceCheckPrompt() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(FACE_REQUIRED_EVENT, show);
    return () => window.removeEventListener(FACE_REQUIRED_EVENT, show);
  }, []);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] bg-black/60 flex items-center justify-center px-5">
      <div className="w-full max-w-sm flex flex-col gap-3">
        <FaceVerifyCard
          title="Confirm it's you"
          onDone={() => {
            setOpen(false);
            toast('Now make your payment again.');
          }}
        />
        <button onClick={() => setOpen(false)} className="text-sm text-white underline">Cancel</button>
      </div>
    </div>
  );
}
