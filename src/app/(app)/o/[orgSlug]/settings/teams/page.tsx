import type { Metadata } from "next";

import { PageContainer, PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";
import { requireOrgContext } from "@/modules/organizations/application/context";
import { listMembers } from "@/modules/organizations/persistence/members";
import { listTeams } from "@/modules/teams/persistence/teams";
import { TeamsManager } from "@/modules/teams/ui/teams-manager";

export const metadata: Metadata = { title: "Teams" };

export default async function TeamsPage({ params, searchParams }: PageProps<"/o/[orgSlug]/settings/teams">) {
  const { orgSlug } = await params;
  const { team: highlightId } = await searchParams;
  const context = await requireOrgContext(orgSlug);
  const supabase = await createClient();
  const canViewMembers = context.permissions.has("members.view");
  const [teams, members] = await Promise.all([
    listTeams(supabase, context.organization.id),
    canViewMembers ? listMembers(supabase, context.organization.id) : Promise.resolve(null),
  ]);

  return (
    <PageContainer>
      <PageHeader
        title="Teams"
        description="Group members into teams. Teams organize people; roles control access."
      />
      <TeamsManager
        orgSlug={orgSlug}
        canManage={context.permissions.has("teams.manage") && context.organization.status === "active"}
        highlightId={typeof highlightId === "string" ? highlightId : undefined}
        teams={teams.map((team) => ({
          id: team.id,
          name: team.name,
          description: team.description,
          memberIds: team.member_ids,
        }))}
        members={
          members
            ?.filter((member) => member.status === "active")
            .map((member) => ({
              id: member.id,
              name: member.display_name || member.email || "Unknown member",
            })) ?? null
        }
      />
    </PageContainer>
  );
}
