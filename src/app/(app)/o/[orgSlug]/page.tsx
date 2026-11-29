import { FolderKanban, ShieldAlert, UserPlus, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageContainer, PageHeader } from "@/components/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { orgPath, projectPath } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { listRoles } from "@/modules/authorization/persistence/roles";
import { getProfile } from "@/modules/identity/persistence/profile";
import { requireOrgContext } from "@/modules/organizations/application/context";
import { countOrganizationMembers } from "@/modules/organizations/persistence/organizations";
import { listProjects } from "@/modules/projects/persistence/projects";

export const metadata: Metadata = { title: "Dashboard" };

export default async function OrganizationDashboardPage({ params }: PageProps<"/o/[orgSlug]">) {
  const { orgSlug } = await params;
  const context = await requireOrgContext(orgSlug);
  const supabase = await createClient();
  const canViewProjects = context.permissions.has("projects.view");
  const canViewMembers = context.permissions.has("members.view");

  const [profile, roles, projects, memberCount] = await Promise.all([
    getProfile(supabase, context.user.id),
    listRoles(supabase, context.organization.id),
    canViewProjects ? listProjects(supabase, context.organization.id) : Promise.resolve([]),
    canViewMembers ? countOrganizationMembers(supabase, context.organization.id) : Promise.resolve(null),
  ]);
  const myRoles = roles.filter((role) => context.roleIds.includes(role.id));
  const firstName = profile?.display_name?.split(" ")[0];

  return (
    <PageContainer>
      <PageHeader
        title={firstName ? `Welcome back, ${firstName}` : "Welcome back"}
        description={context.organization.name}
        actions={
          <>
            {context.permissions.has("members.invite") ? (
              <Button variant="outline" asChild>
                <Link href={`${orgPath(orgSlug, "settings", "members")}?invite=1`}>
                  <UserPlus />
                  Invite
                </Link>
              </Button>
            ) : null}
            {context.permissions.has("projects.create") ? (
              <Button asChild>
                <Link href={`${orgPath(orgSlug, "projects")}?create=1`}>
                  <FolderKanban />
                  New project
                </Link>
              </Button>
            ) : null}
          </>
        }
      />

      {context.mfaBlocked.size > 0 ? (
        <Alert>
          <ShieldAlert />
          <AlertTitle>Two-step verification required</AlertTitle>
          <AlertDescription>
            {context.organization.name} requires two-step verification for administrative actions. Some of
            your permissions are paused until you{" "}
            <Link href="/account/security" className="underline underline-offset-4">
              set up and verify an authenticator
            </Link>
            .
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Your roles</CardDescription>
            <CardTitle className="flex flex-wrap gap-1 text-base">
              {myRoles.map((role) => (
                <Badge key={role.id} variant="secondary">
                  {role.name}
                </Badge>
              ))}
            </CardTitle>
          </CardHeader>
        </Card>
        {memberCount !== null ? (
          <Card>
            <CardHeader>
              <CardDescription>Active members</CardDescription>
              <CardTitle className="flex items-center gap-2 text-2xl">
                <Users className="text-muted-foreground size-5" aria-hidden />
                {memberCount}
              </CardTitle>
            </CardHeader>
          </Card>
        ) : null}
        {canViewProjects ? (
          <Card>
            <CardHeader>
              <CardDescription>Projects you can access</CardDescription>
              <CardTitle className="flex items-center gap-2 text-2xl">
                <FolderKanban className="text-muted-foreground size-5" aria-hidden />
                {projects.length}
              </CardTitle>
            </CardHeader>
          </Card>
        ) : null}
      </div>

      {canViewProjects ? (
        <Card>
          <CardHeader>
            <CardTitle>Projects</CardTitle>
            <CardDescription>Active projects you have access to.</CardDescription>
          </CardHeader>
          <CardContent>
            {projects.length === 0 ? (
              <p className="text-muted-foreground text-sm">No projects yet.</p>
            ) : (
              <ul className="divide-y">
                {projects.slice(0, 8).map((project) => (
                  <li key={project.id} className="py-2">
                    <Link href={projectPath(orgSlug, project.slug)} className="font-medium hover:underline">
                      {project.name}
                    </Link>
                    {project.description ? (
                      <p className="text-muted-foreground line-clamp-1 text-sm">{project.description}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ) : null}
    </PageContainer>
  );
}
