import "server-only";

import { unwrap } from "@/lib/actions";
import type { ServerSupabaseClient } from "@/lib/supabase/server";

export interface SessionRow {
  id: string;
  created_at: string;
  updated_at: string | null;
  refreshed_at: string | null;
  user_agent: string | null;
  ip: string | null;
  aal: string | null;
  not_after: string | null;
  is_current: boolean;
}

export async function listMySessions(supabase: ServerSupabaseClient): Promise<SessionRow[]> {
  const data = unwrap(await supabase.rpc("list_my_sessions"));
  return (data as SessionRow[] | null) ?? [];
}

export async function countRecoveryCodesRemaining(supabase: ServerSupabaseClient): Promise<number> {
  return unwrap(await supabase.rpc("recovery_codes_remaining")) ?? 0;
}

export interface SecurityEventRow {
  id: string;
  action: string;
  created_at: string;
  metadata: Record<string, unknown>;
}

/** The caller's own account-level audit events (RLS: organization_id is null and actor is the caller). */
export async function listMySecurityEvents(
  supabase: ServerSupabaseClient,
  userId: string,
  limit = 20,
): Promise<SecurityEventRow[]> {
  const data = unwrap(
    await supabase
      .from("audit_logs")
      .select("id, action, created_at, metadata")
      .is("organization_id", null)
      .eq("actor_user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit),
  );
  return data as SecurityEventRow[];
}
