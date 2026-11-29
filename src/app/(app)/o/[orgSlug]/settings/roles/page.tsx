import { Lock, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageContainer, PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { orgPath } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { PERMISSIONS } from "@/modules/authorization/domain/permissions";
import { listRoles } from "@/modules/authorization/persistence/roles";
import { requireOrgContext } from "@/modules/organizations/application/context";

export const metadata: Metadata = { title: "Roles" };

export default async function RolesPage({ params }: PageProps<"/o/[orgSlug]/settings/roles">) {
  const { orgSlug } = await params;
  const context = await requireOrgContext(orgSlug);
  const roles = await listRoles(await createClient(), context.organization.id);
  const canManage = context.permissions.has("roles.manage") && context.organization.status === "active";

  return (
    <PageContainer>
      <PageHeader
        title="Roles"
        description="Roles bundle permissions. Members can hold several roles; their permissions combine. Changes apply immediately."
        actions={
          canManage ? (
            <Button asChild>
              <Link href={orgPath(orgSlug, "settings", "roles", "new")}>
                <Plus />
                New role
              </Link>
            </Button>
          ) : null
        }
      />
      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Role</TableHead>
              <TableHead>Permissions</TableHead>
              <TableHead>Assignments</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {roles.map((role) => (
              <TableRow key={role.id}>
                <TableCell>
                  <Link
                    href={orgPath(orgSlug, "settings", "roles", role.id)}
                    className="font-medium hover:underline"
                  >
                    {role.name}
                  </Link>
                  <span className="ml-2 inline-flex gap-1">
                    {role.is_system ? <Badge variant="outline">System</Badge> : null}
                    {role.is_locked ? (
                      <Badge variant="outline">
                        <Lock />
                        Locked
                      </Badge>
                    ) : null}
                  </span>
                  {role.description ? (
                    <p className="text-muted-foreground text-xs">{role.description}</p>
                  ) : null}
                </TableCell>
                <TableCell className="text-sm">
                  {role.grants_all_permissions
                    ? "All permissions"
                    : `${role.permissions.length} of ${PERMISSIONS.length}`}
                </TableCell>
                <TableCell className="text-sm">{role.member_count}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </PageContainer>
  );
}
