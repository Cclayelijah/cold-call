import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageContainer, PageHeader } from "@/components/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { createClient } from "@/lib/supabase/server";
import { canGrantRole, heldPermissions, missingPermissions } from "@/modules/authorization/domain/access";
import { PERMISSIONS } from "@/modules/authorization/domain/permissions";
import { listRoles, type RoleRow } from "@/modules/authorization/persistence/roles";
import { getViewerTimeZone } from "@/modules/identity/application/viewer";
import { getAvatarUrls } from "@/modules/identity/persistence/profile";
import { requireOrgContext } from "@/modules/organizations/application/context";
import { listOrganizationInvitations } from "@/modules/organizations/persistence/invitations";
import { getProfileSummaries, listMembers } from "@/modules/organizations/persistence/members";
import { InvitationsTable } from "@/modules/organizations/ui/invitations-table";
import { InviteDialog } from "@/modules/organizations/ui/invite-dialog";
import { MembersTable } from "@/modules/organizations/ui/members-table";

export const metadata: Metadata = { title: "Members" };

const ALL_PERMISSION_KEYS = PERMISSIONS.map((permission) => permission.key);

function permissionsOf(roleIds: string[], roles: Map<string, RoleRow>): string[] {
  return roleIds.flatMap((roleId) => {
    const role = roles.get(roleId);
    if (!role) return [];
    return role.grants_all_permissions ? ALL_PERMISSION_KEYS : role.permissions;
  });
}

export default async function MembersPage({
  params,
  searchParams,
}: PageProps<"/o/[orgSlug]/settings/members">) {
  const { orgSlug } = await params;
  const { invite, member: highlightId } = await searchParams;
  const context = await requireOrgContext(orgSlug);
  if (!context.permissions.has("members.view")) notFound();

  const supabase = await createClient();
  const canInvite = context.permissions.has("members.invite") && context.organization.status === "active";
  const [members, roles, invitations, timeZone] = await Promise.all([
    listMembers(supabase, context.organization.id),
    listRoles(supabase, context.organization.id),
    canInvite ? listOrganizationInvitations(supabase, context.organization.id) : Promise.resolve([]),
    getViewerTimeZone(context.user.id),
  ]);
  const [avatarUrls, inviters] = await Promise.all([
    getAvatarUrls(
      supabase,
      members.map((member) => member.avatar_path),
    ),
    getProfileSummaries(
      supabase,
      invitations.map((invitation) => invitation.invited_by).filter((id): id is string => Boolean(id)),
    ),
  ]);

  const roleById = new Map(roles.map((role) => [role.id, role]));
  const ownerRoleId = roles.find((role) => role.key === "owner")?.id;
  const actor = { held: heldPermissions(context), isOwner: context.isOwner };
  const roleOptions = roles.map((role) => ({
    id: role.id,
    name: role.name,
    description: role.description,
    grantable: canGrantRole(actor, role, ALL_PERMISSION_KEYS),
  }));

  return (
    <PageContainer>
      <PageHeader
        title="Members"
        description={`${members.filter((member) => member.status === "active").length} active members in ${context.organization.name}.`}
        actions={
          canInvite ? (
            <InviteDialog
              orgSlug={orgSlug}
              roles={roleOptions.filter((role) => role.id !== ownerRoleId)}
              defaultOpen={invite === "1"}
            />
          ) : null
        }
      />
      {context.mfaBlocked.has("members.invite") ||
      context.mfaBlocked.has("members.remove") ||
      context.mfaBlocked.has("roles.manage") ? (
        <Alert>
          <AlertDescription>
            Verify two-step authentication in this session to manage members.
          </AlertDescription>
        </Alert>
      ) : null}
      <MembersTable
        orgSlug={orgSlug}
        timeZone={timeZone}
        highlightId={typeof highlightId === "string" ? highlightId : undefined}
        canManageRoles={context.permissions.has("roles.manage") && context.organization.status === "active"}
        canRemove={context.permissions.has("members.remove")}
        roles={roleOptions}
        members={members.map((member) => {
          const isOwner = ownerRoleId ? member.role_ids.includes(ownerRoleId) : false;
          const isSelf = member.user_id === context.user.id;
          const manageable =
            !isSelf &&
            (context.isOwner ||
              (!isOwner &&
                missingPermissions(actor.held, permissionsOf(member.role_ids, roleById)).length === 0));
          return {
            id: member.id,
            name: member.display_name || member.email || "Unknown member",
            email: member.email,
            avatarUrl: member.avatar_path ? (avatarUrls.get(member.avatar_path) ?? null) : null,
            status: member.status,
            joinedAt: member.joined_at,
            roleIds: member.role_ids,
            isSelf,
            isOwner,
            manageable,
          };
        })}
      />
      {canInvite ? (
        <section className="space-y-3">
          <h2 className="text-base font-semibold">Open invitations</h2>
          <InvitationsTable
            orgSlug={orgSlug}
            timeZone={timeZone}
            invitations={invitations
              .filter(
                (invitation): invitation is typeof invitation & { status: "pending" | "expired" } =>
                  invitation.status === "pending" || invitation.status === "expired",
              )
              .map((invitation) => ({
                id: invitation.id,
                email: invitation.email,
                status: invitation.status,
                expiresAt: invitation.expires_at,
                roleNames: invitation.role_ids.map((roleId) => roleById.get(roleId)?.name ?? "Unknown role"),
                invitedBy: invitation.invited_by
                  ? (inviters.get(invitation.invited_by)?.display_name ??
                    inviters.get(invitation.invited_by)?.email ??
                    null)
                  : null,
              }))}
          />
        </section>
      ) : null}
    </PageContainer>
  );
}
