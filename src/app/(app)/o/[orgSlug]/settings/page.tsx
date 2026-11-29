import type { Metadata } from "next";

import { PageContainer, PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { requireOrgContext } from "@/modules/organizations/application/context";
import { listMembers } from "@/modules/organizations/persistence/members";
import {
  LeaveOrganization,
  OrganizationGeneralForm,
  OrganizationStatusControl,
  TransferOwnership,
} from "@/modules/organizations/ui/organization-settings";

export const metadata: Metadata = { title: "Organization settings" };

export default async function OrganizationSettingsPage({ params }: PageProps<"/o/[orgSlug]/settings">) {
  const { orgSlug } = await params;
  const context = await requireOrgContext(orgSlug);
  const { organization } = context;
  const canManage = context.permissions.has("organization.manage");
  const members = context.isOwner ? await listMembers(await createClient(), organization.id) : [];
  const transferCandidates = members
    .filter((member) => member.status === "active" && member.id !== context.memberId)
    .map((member) => ({
      memberId: member.id,
      name: member.display_name || member.email || "Unknown member",
    }));

  return (
    <PageContainer className="max-w-3xl">
      <PageHeader title="Organization settings" description={organization.name} />

      <Card>
        <CardHeader>
          <CardTitle>General</CardTitle>
          {!canManage ? (
            <CardDescription>
              Only members with Manage organization can change these settings.
            </CardDescription>
          ) : null}
        </CardHeader>
        <CardContent>
          <OrganizationGeneralForm
            orgSlug={orgSlug}
            disabled={!canManage || organization.status !== "active"}
            defaults={{
              name: organization.name,
              requireMfaForPrivileged: organization.require_mfa_for_privileged,
            }}
          />
        </CardContent>
      </Card>

      {context.isOwner ? (
        <Card>
          <CardHeader>
            <CardTitle>Ownership</CardTitle>
            <CardDescription>
              Owners have every permission and can manage other owners. An organization always keeps at least
              one owner.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TransferOwnership orgSlug={orgSlug} candidates={transferCandidates} />
          </CardContent>
        </Card>
      ) : null}

      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle>Danger zone</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {context.isOwner && canManage ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium">
                  {organization.status === "archived" ? "Restore organization" : "Archive organization"}
                </p>
                <p className="text-muted-foreground text-sm">
                  Archiving makes the organization read-only for everyone.
                </p>
              </div>
              <OrganizationStatusControl orgSlug={orgSlug} archived={organization.status === "archived"} />
            </div>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium">Leave organization</p>
              <p className="text-muted-foreground text-sm">
                {context.isOwner
                  ? "Transfer ownership or add another owner first if you are the only owner."
                  : "Remove yourself from this organization."}
              </p>
            </div>
            <LeaveOrganization orgSlug={orgSlug} organizationName={organization.name} />
          </div>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
