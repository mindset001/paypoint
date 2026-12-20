import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { notificationsApi } from '@/lib/api';
import { NOTIFICATIONS_CHANGED } from '@/lib/notificationEvents';

// Refreshed when the admin does something (moves page, returns to the tab,
// reads a notification). Deliberately not on a timer: background requests
// would stop an unattended session from ever timing out.
export function useUnreadCount(enabled: boolean) {
  const pathname = usePathname();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const load = () => {
      if (document.hidden) return;
      notificationsApi.unreadCount()
        .then((r) => setCount(r.data.data.count ?? 0))
        .catch(() => {});
    };
    load();
    window.addEventListener(NOTIFICATIONS_CHANGED, load);
    document.addEventListener('visibilitychange', load);
    return () => {
      window.removeEventListener(NOTIFICATIONS_CHANGED, load);
      document.removeEventListener('visibilitychange', load);
    };
  }, [enabled, pathname]);

  return count;
}
