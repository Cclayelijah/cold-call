"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { assertFound, parseInput, runAction, unwrap, unwrapForField } from "@/lib/actions";
import { orgPath } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { requireOrgActionContext } from "@/modules/organizations/application/context";
import { teamSchema } from "@/modules/teams/domain/schemas";

const teamsPath = (orgSlug: string) => orgPath(orgSlug, "settings", "teams");

export async function createTeamAction(orgSlug: string, input: z.input<typeof teamSchema>) {
  return runAction("teams.create", async () => {
    const values = parseInput(teamSchema, input);
    const context = await requireOrgActionContext(orgSlug, "teams.manage");
    const teamId = assertFound(
      unwrapForField(
        await (
          await createClient()
        ).rpc("create_team", {
          p_org: context.organization.id,
          p_name: values.name,
          p_description: values.description,
        }),
        "name",
      ),
    );
    revalidatePath(teamsPath(orgSlug));
    return { teamId };
  });
}

export async function updateTeamAction(orgSlug: string, teamId: string, input: z.input<typeof teamSchema>) {
  return runAction("teams.update", async () => {
    const id = parseInput(z.uuid(), teamId);
    const values = parseInput(teamSchema, input);
    await requireOrgActionContext(orgSlug, "teams.manage");
    unwrapForField(
      await (
        await createClient()
      ).rpc("update_team", { p_team: id, p_name: values.name, p_description: values.description }),
      "name",
    );
    revalidatePath(teamsPath(orgSlug));
  });
}

export async function setTeamMembersAction(orgSlug: string, teamId: string, memberIds: string[]) {
  return runAction("teams.setMembers", async () => {
    const id = parseInput(z.uuid(), teamId);
    const members = parseInput(z.array(z.uuid()).max(1000), memberIds);
    await requireOrgActionContext(orgSlug, "teams.manage");
    unwrap(await (await createClient()).rpc("set_team_members", { p_team: id, p_member_ids: members }));
    revalidatePath(teamsPath(orgSlug));
  });
}

export async function deleteTeamAction(orgSlug: string, teamId: string) {
  return runAction("teams.delete", async () => {
    const id = parseInput(z.uuid(), teamId);
    await requireOrgActionContext(orgSlug, "teams.manage");
    unwrap(await (await createClient()).rpc("delete_team", { p_team: id }));
    revalidatePath(teamsPath(orgSlug));
  });
}
