import "server-only";

import { unwrap } from "@/lib/actions";
import type { ServerSupabaseClient } from "@/lib/supabase/server";
import type { NotificationItem } from "@/modules/notifications/domain/types";

const PAGE_SIZE = 20;

export async function listRecentNotifications(
  supabase: ServerSupabaseClient,
  userId: string,
): Promise<NotificationItem[]> {
  const data = unwrap(
    await supabase
      .from("notifications")
      .select("id, type, title, body, link_path, read_at, created_at, organization_id")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(PAGE_SIZE),
  );
  return data as NotificationItem[];
}

export async function markNotificationsRead(
  supabase: ServerSupabaseClient,
  userId: string,
  ids: string[] | "all",
) {
  let query = supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", userId)
    .is("read_at", null);
  if (ids !== "all") query = query.in("id", ids);
  unwrap(await query);
}
