import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageContainer, PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { orgPath } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { getViewerTimeZone } from "@/modules/identity/application/viewer";
import { requireOrgContext } from "@/modules/organizations/application/context";
import { listProjects } from "@/modules/projects/persistence/projects";
import { CreateProjectDialog } from "@/modules/projects/ui/create-project-dialog";
import { ProjectsTable } from "@/modules/projects/ui/projects-table";

export const metadata: Metadata = { title: "Projects" };

export default async function ProjectsPage({ params, searchParams }: PageProps<"/o/[orgSlug]/projects">) {
  const { orgSlug } = await params;
  const { archived, create } = await searchParams;
  const context = await requireOrgContext(orgSlug);
  if (!context.permissions.has("projects.view")) notFound();

  const showArchived = archived === "1";
  const canCreate = context.permissions.has("projects.create") && context.organization.status === "active";
  const [projects, timeZone] = await Promise.all([
    listProjects(await createClient(), context.organization.id, { includeArchived: showArchived }),
    getViewerTimeZone(context.user.id),
  ]);

  return (
    <PageContainer>
      <PageHeader
        title="Projects"
        description="Projects you have access to. Role-gated projects are visible only to members holding the required roles."
        actions={canCreate ? <CreateProjectDialog orgSlug={orgSlug} defaultOpen={create === "1"} /> : null}
      />
      <div className="flex justify-end">
        <Button variant="ghost" size="sm" asChild>
          <Link
            href={showArchived ? orgPath(orgSlug, "projects") : `${orgPath(orgSlug, "projects")}?archived=1`}
          >
            {showArchived ? "Hide archived" : "Show archived"}
          </Link>
        </Button>
      </div>
      <ProjectsTable
        orgSlug={orgSlug}
        timeZone={timeZone}
        projects={projects.map((project) => ({
          id: project.id,
          name: project.name,
          slug: project.slug,
          description: project.description,
          status: project.status,
          gated: project.gate_role_ids.length > 0,
          gateMode: project.gate_mode,
          createdAt: project.created_at,
        }))}
      />
    </PageContainer>
  );
}
