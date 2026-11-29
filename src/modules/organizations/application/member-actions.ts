"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { parseInput, runAction, unwrap } from "@/lib/actions";
import { orgPath } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { requireOrgActionContext } from "@/modules/organizations/application/context";
import { memberStatusSchema } from "@/modules/organizations/domain/schemas";

export async function setMemberRolesAction(orgSlug: string, memberId: string, roleIds: string[]) {
  return runAction("members.setRoles", async () => {
    const member = parseInput(z.uuid(), memberId);
    const roles = parseInput(z.array(z.uuid()).min(1, "Choose at least one role.").max(50), roleIds);
    await requireOrgActionContext(orgSlug, "roles.manage");
    unwrap(await (await createClient()).rpc("set_member_roles", { p_member: member, p_role_ids: roles }));
    revalidatePath(orgPath(orgSlug), "layout");
  });
}

export async function setMemberStatusAction(
  orgSlug: string,
  memberId: string,
  status: z.input<typeof memberStatusSchema>,
) {
  return runAction("members.setStatus", async () => {
    const member = parseInput(z.uuid(), memberId);
    const nextStatus = parseInput(memberStatusSchema, status);
    await requireOrgActionContext(orgSlug, "members.remove");
    unwrap(await (await createClient()).rpc("set_member_status", { p_member: member, p_status: nextStatus }));
    revalidatePath(orgPath(orgSlug, "settings", "members"));
  });
}

export async function removeMemberAction(orgSlug: string, memberId: string) {
  return runAction("members.remove", async () => {
    const member = parseInput(z.uuid(), memberId);
    await requireOrgActionContext(orgSlug, "members.remove");
    unwrap(await (await createClient()).rpc("remove_member", { p_member: member }));
    revalidatePath(orgPath(orgSlug, "settings", "members"));
  });
}
