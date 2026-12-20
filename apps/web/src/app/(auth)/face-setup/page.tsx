'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { FaceVerifyCard } from '@/components/FaceCheck';
import { useAuth } from '@/hooks/useAuth';
import { useFaceStatus } from '@/hooks/useFaceStatus';

export default function FaceSetupPage() {
  const router = useRouter();
  const { logout } = useAuth();
  const { status } = useFaceStatus();

  // Nothing to do if it's already set up or switched off.
  useEffect(() => {
    if (status && (status.verified || !status.enabled)) router.replace('/home');
  }, [status, router]);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-gray-500 text-sm text-center">
        Take a selfie to secure your account. We use it to check it&apos;s really you before large payments.
      </p>
      <FaceVerifyCard title="Set up face verification" onDone={() => router.replace('/home')} />
      {status && !status.required && (
        <button onClick={() => router.replace('/home')} className="text-sm text-gray-500 underline">Do this later</button>
      )}
      <button onClick={logout} className="text-sm text-gray-400 underline">Sign out</button>
    </div>
  );
}
