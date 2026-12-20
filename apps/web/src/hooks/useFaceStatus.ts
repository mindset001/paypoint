import { useCallback, useEffect, useState } from 'react';
import { profileApi } from '@/lib/api';

export interface FaceStatus {
  enabled: boolean;
  requireAll: boolean;
  payoutThresholdNGN: number;
  verified: boolean;
  required: boolean;
  canVerify: boolean; // has a NIN/BVN on file, so only a selfie is missing
}

export function useFaceStatus(enabled = true) {
  const [status, setStatus] = useState<FaceStatus | null>(null);
  const reload = useCallback(() => {
    profileApi.faceStatus().then((r) => setStatus(r.data.data)).catch(() => {});
  }, []);
  useEffect(() => { if (enabled) reload(); }, [enabled, reload]);
  return { status, reload };
}
