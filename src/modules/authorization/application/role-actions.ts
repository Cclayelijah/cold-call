"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { assertFound, parseInput, runAction, unwrap, unwrapForField } from "@/lib/actions";
import { orgPath } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { roleSchema } from "@/modules/authorization/domain/schemas";
import { requireOrgActionContext } from "@/modules/organizations/application/context";

export async function createRoleAction(orgSlug: string, input: z.input<typeof roleSchema>) {
  return runAction("roles.create", async () => {
    const values = parseInput(roleSchema, input);
    const context = await requireOrgActionContext(orgSlug, "roles.manage");
    const roleId = assertFound(
      unwrapForField(
        await (
          await createClient()
        ).rpc("create_role", {
          p_org: context.organization.id,
          p_name: values.name,
          p_description: values.description,
          p_permissions: values.permissions,
        }),
        "name",
      ),
    );
    revalidatePath(orgPath(orgSlug), "layout");
    redirect(orgPath(orgSlug, "settings", "roles", roleId));
  });
}

export async function updateRoleAction(orgSlug: string, roleId: string, input: z.input<typeof roleSchema>) {
  return runAction("roles.update", async () => {
    const id = parseInput(z.uuid(), roleId);
    const values = parseInput(roleSchema, input);
    await requireOrgActionContext(orgSlug, "roles.manage");
    unwrapForField(
      await (
        await createClient()
      ).rpc("update_role", {
        p_role: id,
        p_name: values.name,
        p_description: values.description,
        p_permissions: values.permissions,
      }),
      "name",
    );
    revalidatePath(orgPath(orgSlug), "layout");
  });
}

export async function deleteRoleAction(orgSlug: string, roleId: string) {
  return runAction("roles.delete", async () => {
    const id = parseInput(z.uuid(), roleId);
    await requireOrgActionContext(orgSlug, "roles.manage");
    unwrap(await (await createClient()).rpc("delete_role", { p_role: id }));
    revalidatePath(orgPath(orgSlug), "layout");
    redirect(orgPath(orgSlug, "settings", "roles"));
  });
}
