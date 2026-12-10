'use client';
import { useRef, type ChangeEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera } from 'lucide-react';
import toast from 'react-hot-toast';
import { profileApi } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { getErrorMessage } from '@/lib/utils';
import { toAvatarDataUrl } from '@/lib/image';

export function AvatarPicker({ initials }: { initials: string }) {
  const userId = useAuthStore((s) => s.user?.id);
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const key = ['avatar', userId];

  const { data: image } = useQuery({
    queryKey: key,
    queryFn: async () => ((await profileApi.getAvatar()).data.data.image as string | null),
    enabled: !!userId,
    staleTime: Infinity,
  });

  const save = useMutation({
    // null removes the picture
    mutationFn: async (file: File | null) => {
      if (!file) {
        await profileApi.removeAvatar();
        return null;
      }
      const dataUrl = await toAvatarDataUrl(file);
      await profileApi.setAvatar(dataUrl);
      return dataUrl;
    },
    onSuccess: (next) => {
      queryClient.setQueryData(key, next);
      toast.success(next ? 'Profile picture updated' : 'Profile picture removed');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // so picking the same file again still fires
    if (file) save.mutate(file);
  };

  return (
    <div className="flex flex-col items-center gap-1.5 flex-shrink-0">
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={save.isPending}
        aria-label="Change profile picture"
        className="relative w-16 h-16"
      >
        <span className="w-16 h-16 bg-brand-blue rounded-full flex items-center justify-center overflow-hidden">
          {image
            // eslint-disable-next-line @next/next/no-img-element -- a data URL, nothing for next/image to optimize
            ? <img src={image} alt="Your profile picture" className="w-full h-full object-cover" />
            : <span className="text-white text-2xl font-black">{initials}</span>}
        </span>
        {save.isPending && (
          <span className="absolute inset-0 rounded-full bg-black/50 flex items-center justify-center">
            <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          </span>
        )}
        <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-white text-brand-blue flex items-center justify-center shadow">
          <Camera size={13} />
        </span>
      </button>
      {image && !save.isPending && (
        <button type="button" onClick={() => save.mutate(null)} className="text-[11px] text-white/60 underline">
          Remove
        </button>
      )}
      <input ref={input} type="file" accept="image/*" onChange={onPick} className="hidden" />
    </div>
  );
}
