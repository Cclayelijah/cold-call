import "server-only";

import type { ServerSupabaseClient } from "@/lib/supabase/server";

export interface AuditLogRow {
  id: string;
  project_id: string | null;
  actor_user_id: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface AuditLogFilters {
  action?: string;
  actorUserId?: string;
}

/**
 * Organization audit events, newest first (RLS: audit.view; project-scoped rows also need project
 * access). Uses an exact count for pagination.
 */
export async function listAuditLogs(
  supabase: ServerSupabaseClient,
  orgId: string,
  page: number,
  pageSize: number,
  filters: AuditLogFilters = {},
): Promise<{ rows: AuditLogRow[]; total: number }> {
  let query = supabase
    .from("audit_logs")
    .select("id, project_id, actor_user_id, action, target_type, target_id, metadata, created_at", {
      count: "exact",
    })
    .eq("organization_id", orgId);
  if (filters.action) query = query.like("action", `${filters.action.replace(/[%_\\]/g, "\\$&")}%`);
  if (filters.actorUserId) query = query.eq("actor_user_id", filters.actorUserId);
  const from = (page - 1) * pageSize;
  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .range(from, from + pageSize - 1);
  if (error) throw error;
  return { rows: (data ?? []) as AuditLogRow[], total: count ?? 0 };
}
