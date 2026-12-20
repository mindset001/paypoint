'use client';
import { useRef, useState, type ChangeEvent } from 'react';
import { ScanFace } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { profileApi } from '@/lib/api';
import { getErrorMessage } from '@/lib/utils';
import { toSelfieDataUrl } from '@/lib/image';

// Opens the front camera on phones (`capture="user"`). The server's liveness
// check is what stops a photo of a photo.
export function SelfieInput({ value, onChange }: { value: string | null; onChange: (selfie: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null);

  const onPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      onChange(await toSelfieDataUrl(file));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="flex flex-col items-center gap-2">
      {value && (
        // eslint-disable-next-line @next/next/no-img-element -- local data URL preview
        <img src={value} alt="Your selfie" className="w-32 h-32 rounded-full object-cover" />
      )}
      <button type="button" onClick={() => input.current?.click()} className="flex items-center gap-2 text-sm font-semibold text-brand-blue">
        <ScanFace size={20} /> {value ? 'Retake selfie' : 'Take a selfie'}
      </button>
      <p className="text-xs text-ink-muted text-center">Good light, face the camera, no glasses or hat.</p>
      <input ref={input} type="file" accept="image/*" capture="user" onChange={onPick} className="hidden" />
    </div>
  );
}

export function FaceVerifyCard({ title, onDone }: { title: string; onDone: () => void }) {
  const [selfie, setSelfie] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!selfie) return;
    setLoading(true);
    try {
      await profileApi.faceVerify(selfie);
      toast.success('Face check passed');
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
      <h2 className="font-semibold text-ink text-center">{title}</h2>
      <SelfieInput value={selfie} onChange={setSelfie} />
      <Button fullWidth loading={loading} disabled={!selfie} onClick={submit}>Verify my face</Button>
    </div>
  );
}
