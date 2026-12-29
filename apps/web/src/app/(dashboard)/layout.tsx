'use client';
import { useEffect, type ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuthStore } from '@/store/auth.store';
import { useFaceStatus } from '@/hooks/useFaceStatus';
import { faceSetupSkipped } from '@/lib/faceSkip';
import { BottomNav } from '@/components/ui/BottomNav';
import { Sidebar } from '@/components/ui/Sidebar';
import { AnnouncementPopup } from '@/components/ui/AnnouncementPopup';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const { isAuthenticated, user, _hasHydrated } = useAuthStore();
  const router = useRouter();
  const pathname = usePathname();
  const face = useFaceStatus(isAuthenticated);

  // New accounts are offered face verification straight after signing in, but
  // can skip it ("Do this later") and carry on — see lib/faceSkip.ts.
  useEffect(() => {
    if (face.status?.required && !faceSetupSkipped()) router.replace('/face-setup');
  }, [face.status?.required, router]);

  useEffect(() => {
    if (!_hasHydrated) return;
    if (!isAuthenticated) {
      router.replace('/login');
    } else if (user?.needsPhone) {
      // Google sign-up with no phone yet — direct navigation here (not just
      // the post-login redirect in login/page.tsx) still needs to gate on it.
      router.replace('/add-phone');
    }
  }, [isAuthenticated, user?.needsPhone, _hasHydrated, router]);

  if (!_hasHydrated) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-canvas">
        <div className="w-8 h-8 border-2 border-brand-blue border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated || user?.needsPhone) return null;

  return (
    <div className="min-h-screen bg-canvas flex">
      <AnnouncementPopup />

      {/* Desktop sidebar */}
      <Sidebar />

      {/* Main content */}
      <div className="flex-1 flex flex-col min-h-screen min-w-0">
        <main className="flex-1 pb-20 md:pb-0 overflow-y-auto hide-scrollbar">
          {/* Constrain content width on desktop */}
          <div className="md:max-w-3xl md:mx-auto">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={pathname}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>

        {/* Mobile-only bottom nav */}
        <BottomNav />
      </div>
    </div>
  );
}
