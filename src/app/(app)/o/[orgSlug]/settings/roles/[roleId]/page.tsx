import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageContainer, PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";
import { heldPermissions, missingPermissions } from "@/modules/authorization/domain/access";
import { findRole } from "@/modules/authorization/persistence/roles";
import { RoleEditor } from "@/modules/authorization/ui/role-editor";
import { requireOrgContext } from "@/modules/organizations/application/context";

export const metadata: Metadata = { title: "Role" };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function RolePage({ params }: PageProps<"/o/[orgSlug]/settings/roles/[roleId]">) {
  const { orgSlug, roleId } = await params;
  const context = await requireOrgContext(orgSlug);
  if (!UUID_PATTERN.test(roleId)) notFound();
  const role = await findRole(await createClient(), context.organization.id, roleId);
  if (!role) notFound();

  const held = heldPermissions(context);
  const canEdit =
    context.permissions.has("roles.manage") &&
    context.organization.status === "active" &&
    !role.is_locked &&
    missingPermissions(held, role.permissions).length === 0;

  return (
    <PageContainer className="max-w-4xl">
      <PageHeader
        title={role.name}
        description={
          role.is_locked
            ? "Locked system role."
            : canEdit
              ? "Edit permissions. Members holding this role are affected immediately."
              : context.permissions.has("roles.manage")
                ? "You cannot edit this role because it includes permissions you do not hold."
                : "View-only."
        }
      />
      <RoleEditor
        orgSlug={orgSlug}
        role={{
          id: role.id,
          name: role.name,
          description: role.description,
          isSystem: role.is_system,
          memberCount: role.member_count,
        }}
        initialPermissions={role.permissions}
        actorPermissions={[...held]}
        readOnly={!canEdit}
        grantsAll={role.grants_all_permissions}
      />
    </PageContainer>
  );
}
