export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link_path: string | null;
  read_at: string | null;
  created_at: string;
  organization_id: string | null;
}

/** Newest first, de-duplicated by id; keeps at most `limit` items. */
export function mergeNotifications(
  existing: NotificationItem[],
  incoming: NotificationItem[],
  limit = 20,
): NotificationItem[] {
  const byId = new Map<string, NotificationItem>();
  for (const item of [...incoming, ...existing]) if (!byId.has(item.id)) byId.set(item.id, item);
  return [...byId.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit);
}
