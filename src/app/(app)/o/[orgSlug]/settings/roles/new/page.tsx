import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageContainer, PageHeader } from "@/components/page-header";
import { heldPermissions } from "@/modules/authorization/domain/access";
import { RoleEditor } from "@/modules/authorization/ui/role-editor";
import { requireOrgContext } from "@/modules/organizations/application/context";

export const metadata: Metadata = { title: "New role" };

export default async function NewRolePage({ params }: PageProps<"/o/[orgSlug]/settings/roles/new">) {
  const { orgSlug } = await params;
  const context = await requireOrgContext(orgSlug);
  if (!context.permissions.has("roles.manage") || context.organization.status !== "active") notFound();

  return (
    <PageContainer className="max-w-4xl">
      <PageHeader title="New role" description="You can only grant permissions you hold yourself." />
      <RoleEditor
        orgSlug={orgSlug}
        initialPermissions={[]}
        actorPermissions={[...heldPermissions(context)]}
        readOnly={false}
      />
    </PageContainer>
  );
}
