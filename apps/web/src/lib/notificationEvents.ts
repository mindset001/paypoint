// Lets the unread badge update as soon as something is marked read.
export const NOTIFICATIONS_CHANGED = 'paycen:notifications-changed';
export const announceNotificationsChanged = () => window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
