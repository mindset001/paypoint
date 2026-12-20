import { NotificationsView } from '@/components/NotificationsView';

export default function AdminNotificationsPage() {
  return (
    <div className="max-w-3xl">
      <NotificationsView inAdmin />
    </div>
  );
}
