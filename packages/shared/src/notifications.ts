/** In-app notification kinds the app knows how to show. Unknown kinds are ignored. */
export const NOTIFICATION_KINDS = [
  'pickup.collected',
  'pickup.reminder',
  'reservation.no_show',
] as const;

export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export function isNotificationKind(kind: string): kind is NotificationKind {
  return (NOTIFICATION_KINDS as readonly string[]).includes(kind);
}
