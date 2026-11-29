"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { parseInput, runAction, unwrap, unwrapForField } from "@/lib/actions";
import { AppError } from "@/lib/errors";
import { orgPath } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { requireOrgActionContext } from "@/modules/organizations/application/context";
import { projectGatesSchema, projectSchema, projectStatusSchema } from "@/modules/projects/domain/schemas";

export async function createProjectAction(orgSlug: string, input: z.input<typeof projectSchema>) {
  return runAction("projects.create", async () => {
    const values = parseInput(projectSchema, input);
    const context = await requireOrgActionContext(orgSlug, "projects.create");
    unwrapForField(
      await (
        await createClient()
      ).rpc("create_project", {
        p_org: context.organization.id,
        p_name: values.name,
        p_slug: values.slug,
        p_description: values.description,
        p_time_zone: values.timeZone,
      }),
      "slug",
    );
    revalidatePath(orgPath(orgSlug), "layout");
    return { slug: values.slug };
  });
}

export async function updateProjectAction(
  orgSlug: string,
  projectId: string,
  input: z.input<typeof projectSchema>,
) {
  return runAction("projects.update", async () => {
    const id = parseInput(z.uuid(), projectId);
    const values = parseInput(projectSchema, input);
    await requireOrgActionContext(orgSlug, "projects.update");
    unwrapForField(
      await (
        await createClient()
      ).rpc("update_project", {
        p_project: id,
        p_name: values.name,
        p_slug: values.slug,
        p_description: values.description,
        p_time_zone: values.timeZone,
      }),
      "slug",
    );
    revalidatePath(orgPath(orgSlug), "layout");
    return { slug: values.slug };
  });
}

export async function setProjectGatesAction(
  orgSlug: string,
  projectId: string,
  input: z.input<typeof projectGatesSchema>,
) {
  return runAction("projects.setGates", async () => {
    const id = parseInput(z.uuid(), projectId);
    const values = parseInput(projectGatesSchema, input);
    await requireOrgActionContext(orgSlug, "projects.gates.manage");
    unwrap(
      await (
        await createClient()
      ).rpc("set_project_gates", { p_project: id, p_mode: values.mode, p_role_ids: values.roleIds }),
    );
    revalidatePath(orgPath(orgSlug), "layout");
  });
}

export async function setProjectStatusAction(
  orgSlug: string,
  projectId: string,
  status: z.input<typeof projectStatusSchema>,
) {
  return runAction("projects.setStatus", async () => {
    const id = parseInput(z.uuid(), projectId);
    const nextStatus = parseInput(projectStatusSchema, status);
    await requireOrgActionContext(orgSlug, "projects.delete");
    unwrap(await (await createClient()).rpc("set_project_status", { p_project: id, p_status: nextStatus }));
    revalidatePath(orgPath(orgSlug), "layout");
  });
}

export async function deleteProjectAction(
  orgSlug: string,
  projectId: string,
  projectSlug: string,
  confirmation: string,
) {
  return runAction("projects.delete", async () => {
    const id = parseInput(z.uuid(), projectId);
    if (confirmation.trim() !== projectSlug) {
      throw new AppError("VALIDATION", "Type the project URL to confirm.", {
        fieldErrors: { confirmation: ["Does not match the project URL."] },
      });
    }
    await requireOrgActionContext(orgSlug, "projects.delete");
    unwrap(await (await createClient()).rpc("delete_project", { p_project: id }));
    revalidatePath(orgPath(orgSlug), "layout");
    redirect(orgPath(orgSlug, "projects"));
  });
}
