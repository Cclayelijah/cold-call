import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageContainer, PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { listRoles } from "@/modules/authorization/persistence/roles";
import { listMemberRoleAssignments } from "@/modules/organizations/persistence/members";
import { requireProject } from "@/modules/projects/application/loaders";
import { getProjectAccessPreview } from "@/modules/projects/persistence/projects";
import { GatesEditor, ProjectDangerZone, ProjectDetailsForm } from "@/modules/projects/ui/project-settings";

export const metadata: Metadata = { title: "Project settings" };

export default async function ProjectSettingsPage({
  params,
}: PageProps<"/o/[orgSlug]/projects/[projectSlug]/settings">) {
  const { orgSlug, projectSlug } = await params;
  const { context, project } = await requireProject(orgSlug, projectSlug);
  const canUpdate = context.permissions.has("projects.update");
  const canManageGates = context.permissions.has("projects.gates.manage");
  const canDelete = context.permissions.has("projects.delete");
  if (!canUpdate && !canManageGates && !canDelete) notFound();

  const supabase = await createClient();
  const [roles, preview, assignments] = await Promise.all([
    canManageGates ? listRoles(supabase, context.organization.id) : Promise.resolve([]),
    canManageGates ? getProjectAccessPreview(supabase, project.id) : Promise.resolve([]),
    canManageGates
      ? listMemberRoleAssignments(supabase, context.organization.id)
      : Promise.resolve(new Map<string, string[]>()),
  ]);
  const orgActive = context.organization.status === "active";

  return (
    <PageContainer className="max-w-3xl">
      <PageHeader title="Project settings" description={project.name} />

      {canUpdate ? (
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent>
            <ProjectDetailsForm
              orgSlug={orgSlug}
              disabled={!orgActive}
              project={{
                id: project.id,
                name: project.name,
                slug: project.slug,
                description: project.description,
                timeZone: project.settings?.time_zone ?? "UTC",
              }}
            />
          </CardContent>
        </Card>
      ) : null}

      {canManageGates ? (
        <Card>
          <CardHeader>
            <CardTitle>Access rules</CardTitle>
            <CardDescription>
              Role gates restrict who can open this project. Members still need the View projects permission,
              and owners and administrators always have access.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <GatesEditor
              key={`${project.gate_mode}:${project.gate_role_ids.join(",")}`}
              orgSlug={orgSlug}
              projectId={project.id}
              roles={roles.map((role) => ({ id: role.id, name: role.name }))}
              initialMode={project.gate_mode}
              initialRoleIds={project.gate_role_ids}
              members={preview.map((entry) => ({
                memberId: entry.member_id,
                name: entry.display_name || entry.email || "Unknown member",
                roleIds: assignments.get(entry.member_id) ?? [],
                hasViewPermission: entry.reason !== "missing_permission",
                bypass: entry.reason === "admin_bypass",
              }))}
            />
          </CardContent>
        </Card>
      ) : null}

      {canDelete ? (
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle>Danger zone</CardTitle>
          </CardHeader>
          <CardContent>
            <ProjectDangerZone
              orgSlug={orgSlug}
              project={{ id: project.id, name: project.name, slug: project.slug, status: project.status }}
            />
          </CardContent>
        </Card>
      ) : null}
    </PageContainer>
  );
}
