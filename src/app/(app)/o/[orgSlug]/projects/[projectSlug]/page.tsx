import { Settings } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageContainer, PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/format";
import { orgPath, projectPath } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { listRoles } from "@/modules/authorization/persistence/roles";
import { getViewerTimeZone } from "@/modules/identity/application/viewer";
import { requireProject } from "@/modules/projects/application/loaders";

export async function generateMetadata({
  params,
}: PageProps<"/o/[orgSlug]/projects/[projectSlug]">): Promise<Metadata> {
  const { orgSlug, projectSlug } = await params;
  const { project } = await requireProject(orgSlug, projectSlug);
  return { title: project.name };
}

export default async function ProjectPage({ params }: PageProps<"/o/[orgSlug]/projects/[projectSlug]">) {
  const { orgSlug, projectSlug } = await params;
  const { context, project } = await requireProject(orgSlug, projectSlug);
  const [roles, timeZone] = await Promise.all([
    listRoles(await createClient(), context.organization.id),
    getViewerTimeZone(context.user.id),
  ]);
  const gateRoles = roles.filter((role) => project.gate_role_ids.includes(role.id));
  const canManage = ["projects.update", "projects.gates.manage", "projects.delete"].some((key) =>
    context.permissions.has(key),
  );

  return (
    <PageContainer>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            {project.name}
            {project.status === "archived" ? <Badge variant="outline">Archived</Badge> : null}
          </span>
        }
        description={project.description ?? undefined}
        actions={
          canManage ? (
            <Button variant="outline" asChild>
              <Link href={projectPath(orgSlug, project.slug, "settings")}>
                <Settings />
                Project settings
              </Link>
            </Button>
          ) : null
        }
      />
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              <dt className="text-muted-foreground">URL</dt>
              <dd className="font-mono">{project.slug}</dd>
              <dt className="text-muted-foreground">Time zone</dt>
              <dd>{project.settings?.time_zone ?? "UTC"}</dd>
              <dt className="text-muted-foreground">Currency</dt>
              <dd>{project.settings?.default_currency ?? "USD"}</dd>
              <dt className="text-muted-foreground">Created</dt>
              <dd>{formatDate(project.created_at, timeZone)}</dd>
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Access</CardTitle>
            <CardDescription>
              {gateRoles.length === 0
                ? "Every member with the View projects permission can open this project."
                : project.gate_mode === "any"
                  ? "Members need View projects and at least one of these roles. Owners and administrators always have access."
                  : "Members need View projects and all of these roles. Owners and administrators always have access."}
            </CardDescription>
          </CardHeader>
          {gateRoles.length > 0 ? (
            <CardContent className="flex flex-wrap gap-1">
              {gateRoles.map((role) => (
                <Badge key={role.id} variant="secondary">
                  {role.name}
                </Badge>
              ))}
            </CardContent>
          ) : null}
        </Card>
      </div>
      <p className="text-muted-foreground text-sm">
        Contacts, calling and pipeline for this project arrive in upcoming phases.{" "}
        <Link href={orgPath(orgSlug, "projects")} className="underline underline-offset-4">
          Back to projects
        </Link>
      </p>
    </PageContainer>
  );
}
