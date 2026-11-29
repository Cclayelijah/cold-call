import "server-only";

import { unwrap } from "@/lib/actions";
import type { ServerSupabaseClient } from "@/lib/supabase/server";

export interface MemberRow {
  id: string;
  user_id: string;
  status: "active" | "suspended" | "removed";
  joined_at: string;
  role_ids: string[];
  display_name: string | null;
  email: string | null;
  avatar_path: string | null;
}

export interface ProfileSummary {
  id: string;
  display_name: string | null;
  email: string | null;
  avatar_path: string | null;
}

/** Profiles visible to the caller (RLS: self or sharing an active organization). */
export async function getProfileSummaries(
  supabase: ServerSupabaseClient,
  userIds: string[],
): Promise<Map<string, ProfileSummary>> {
  const unique = [...new Set(userIds)];
  if (unique.length === 0) return new Map();
  const data = unwrap(
    await supabase.from("profiles").select("id, display_name, email, avatar_path").in("id", unique),
  );
  return new Map((data as ProfileSummary[]).map((profile) => [profile.id, profile]));
}

/** member_id to role_ids for the organization (RLS: active members). */
export async function listMemberRoleAssignments(
  supabase: ServerSupabaseClient,
  orgId: string,
): Promise<Map<string, string[]>> {
  const data = unwrap(
    await supabase.from("member_roles").select("member_id, role_id").eq("organization_id", orgId),
  );
  const assignments = new Map<string, string[]>();
  for (const { member_id: memberId, role_id: roleId } of data as Array<{
    member_id: string;
    role_id: string;
  }>) {
    assignments.set(memberId, [...(assignments.get(memberId) ?? []), roleId]);
  }
  return assignments;
}

/** Active and suspended members (RLS: members.view). */
export async function listMembers(supabase: ServerSupabaseClient, orgId: string): Promise<MemberRow[]> {
  const data = unwrap(
    await supabase
      .from("organization_members")
      .select("id, user_id, status, joined_at, member_roles (role_id)")
      .eq("organization_id", orgId)
      .in("status", ["active", "suspended"])
      .order("joined_at"),
  );
  const rows = data as unknown as Array<
    Omit<MemberRow, "role_ids" | "display_name" | "email" | "avatar_path"> & {
      member_roles: Array<{ role_id: string }>;
    }
  >;
  const profiles = await getProfileSummaries(
    supabase,
    rows.map((row) => row.user_id),
  );
  return rows
    .map(({ member_roles: roles, ...row }) => {
      const profile = profiles.get(row.user_id);
      return {
        ...row,
        role_ids: roles.map((role) => role.role_id),
        display_name: profile?.display_name ?? null,
        email: profile?.email ?? null,
        avatar_path: profile?.avatar_path ?? null,
      };
    })
    .sort((a, b) => (a.display_name ?? a.email ?? "").localeCompare(b.display_name ?? b.email ?? ""));
}
