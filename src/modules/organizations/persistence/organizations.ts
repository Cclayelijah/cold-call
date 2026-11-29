import "server-only";

import { unwrap } from "@/lib/actions";
import type { ServerSupabaseClient } from "@/lib/supabase/server";

export interface OrganizationRow {
  id: string;
  name: string;
  slug: string;
  status: "active" | "archived";
  require_mfa_for_privileged: boolean;
  created_at: string;
}

export interface RawOrgContext {
  organization_id: string;
  member_id: string;
  permissions: string[];
  mfa_blocked_permissions: string[];
  role_ids: string[];
  is_owner: boolean;
  is_admin: boolean;
}

const ORGANIZATION_COLUMNS = "id, name, slug, status, require_mfa_for_privileged, created_at";

/** Organizations where the caller is an active member (RLS-filtered). */
export async function listMyOrganizations(supabase: ServerSupabaseClient): Promise<OrganizationRow[]> {
  const data = unwrap(await supabase.from("organizations").select(ORGANIZATION_COLUMNS).order("name"));
  return data as OrganizationRow[];
}

export async function findOrganizationBySlug(
  supabase: ServerSupabaseClient,
  slug: string,
): Promise<OrganizationRow | null> {
  const data = unwrap(
    await supabase.from("organizations").select(ORGANIZATION_COLUMNS).eq("slug", slug).maybeSingle(),
  );
  return data as OrganizationRow | null;
}

export async function getMyOrgContext(
  supabase: ServerSupabaseClient,
  orgId: string,
): Promise<RawOrgContext | null> {
  const data = unwrap(await supabase.rpc("my_org_context", { p_org: orgId }));
  return (data as RawOrgContext | null) ?? null;
}

export async function countOrganizationMembers(
  supabase: ServerSupabaseClient,
  orgId: string,
): Promise<number> {
  const { count, error } = await supabase
    .from("organization_members")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId)
    .eq("status", "active");
  if (error) throw error;
  return count ?? 0;
}
