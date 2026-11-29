import "server-only";

import { unwrap } from "@/lib/actions";
import type { ServerSupabaseClient } from "@/lib/supabase/server";

export interface MyInvitation {
  invitation_id: string;
  organization_name: string;
  inviter_name: string | null;
  expires_at: string;
  created_at: string;
}

/** Pending invitations addressed to the caller's confirmed email. */
export async function listMyInvitations(supabase: ServerSupabaseClient): Promise<MyInvitation[]> {
  const data = unwrap(await supabase.rpc("list_my_invitations"));
  return (data as MyInvitation[] | null) ?? [];
}

export interface InvitationPreview {
  invitation_id: string;
  organization_name: string | null;
  inviter_name: string | null;
  status: "pending" | "accepted" | "revoked" | "expired";
  expires_at: string;
  email_hint: string;
  email_matches: boolean;
}

export async function getInvitationByToken(
  supabase: ServerSupabaseClient,
  token: string,
): Promise<InvitationPreview | null> {
  const data = unwrap(await supabase.rpc("get_invitation_by_token", { p_token: token }));
  return (data as InvitationPreview | null) ?? null;
}

export interface OrgInvitationRow {
  id: string;
  email: string;
  status: "pending" | "accepted" | "revoked" | "expired";
  expires_at: string;
  created_at: string;
  invited_by: string | null;
  role_ids: string[];
}

/** Open invitations of an organization (RLS: members.invite). */
export async function listOrganizationInvitations(
  supabase: ServerSupabaseClient,
  orgId: string,
): Promise<OrgInvitationRow[]> {
  const data = unwrap(
    await supabase
      .from("organization_invitations")
      .select(
        "id, email, status, expires_at, created_at, invited_by, organization_invitation_roles (role_id)",
      )
      .eq("organization_id", orgId)
      .in("status", ["pending", "expired"])
      .order("created_at", { ascending: false })
      .limit(200),
  );
  return (
    data as unknown as Array<
      Omit<OrgInvitationRow, "role_ids"> & { organization_invitation_roles: Array<{ role_id: string }> }
    >
  ).map(({ organization_invitation_roles: roles, ...row }) => ({
    ...row,
    status: row.status === "pending" && new Date(row.expires_at) <= new Date() ? "expired" : row.status,
    role_ids: roles.map((role) => role.role_id),
  }));
}
