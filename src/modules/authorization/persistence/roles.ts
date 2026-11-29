import "server-only";

import { unwrap } from "@/lib/actions";
import type { ServerSupabaseClient } from "@/lib/supabase/server";

export interface RoleRow {
  id: string;
  key: string | null;
  name: string;
  description: string | null;
  is_system: boolean;
  is_locked: boolean;
  grants_all_permissions: boolean;
  permissions: string[];
  member_count: number;
}

const ROLE_SELECT =
  "id, key, name, description, is_system, is_locked, grants_all_permissions, role_permissions (permission_key), member_roles (member_id)";

type RawRole = Omit<RoleRow, "permissions" | "member_count"> & {
  role_permissions: Array<{ permission_key: string }>;
  member_roles: Array<{ member_id: string }>;
};

function toRoleRow({ role_permissions: permissions, member_roles: members, ...role }: RawRole): RoleRow {
  return {
    ...role,
    permissions: permissions.map((permission) => permission.permission_key),
    member_count: members.length,
  };
}

/** Roles of an organization (RLS: active members). */
export async function listRoles(supabase: ServerSupabaseClient, orgId: string): Promise<RoleRow[]> {
  const data = unwrap(
    await supabase
      .from("roles")
      .select(ROLE_SELECT)
      .eq("organization_id", orgId)
      .order("sort_order")
      .order("name"),
  );
  return (data as unknown as RawRole[]).map(toRoleRow);
}

export async function findRole(
  supabase: ServerSupabaseClient,
  orgId: string,
  roleId: string,
): Promise<RoleRow | null> {
  const data = unwrap(
    await supabase
      .from("roles")
      .select(ROLE_SELECT)
      .eq("organization_id", orgId)
      .eq("id", roleId)
      .maybeSingle(),
  );
  return data ? toRoleRow(data as unknown as RawRole) : null;
}
