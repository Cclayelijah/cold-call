"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { parseInput, runAction, unwrap, unwrapForField } from "@/lib/actions";
import { APP_HOME, orgPath } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { requireActionUser } from "@/modules/identity/application/session";
import { requireOrgActionContext } from "@/modules/organizations/application/context";
import {
  createOrganizationSchema,
  organizationSettingsSchema,
  organizationStatusSchema,
} from "@/modules/organizations/domain/schemas";

export async function createOrganizationAction(input: z.input<typeof createOrganizationSchema>) {
  return runAction("organizations.create", async () => {
    const values = parseInput(createOrganizationSchema, input);
    await requireActionUser();
    const supabase = await createClient();
    unwrapForField(
      await supabase.rpc("create_organization", { p_name: values.name, p_slug: values.slug }),
      "slug",
    );
    revalidatePath("/", "layout");
    return { slug: values.slug };
  });
}

export async function updateOrganizationAction(
  orgSlug: string,
  input: z.input<typeof organizationSettingsSchema>,
) {
  return runAction("organizations.update", async () => {
    const values = parseInput(organizationSettingsSchema, input);
    const context = await requireOrgActionContext(orgSlug, "organization.manage");
    const supabase = await createClient();
    unwrap(
      await supabase.rpc("update_organization", {
        p_org: context.organization.id,
        p_name: values.name,
        p_require_mfa_for_privileged: values.requireMfaForPrivileged,
      }),
    );
    revalidatePath(orgPath(orgSlug), "layout");
  });
}

export async function setOrganizationStatusAction(
  orgSlug: string,
  status: z.input<typeof organizationStatusSchema>,
) {
  return runAction("organizations.setStatus", async () => {
    const nextStatus = parseInput(organizationStatusSchema, status);
    const context = await requireOrgActionContext(orgSlug, "organization.manage");
    unwrap(
      await (
        await createClient()
      ).rpc("set_organization_status", { p_org: context.organization.id, p_status: nextStatus }),
    );
    revalidatePath(orgPath(orgSlug), "layout");
  });
}

export async function leaveOrganizationAction(orgSlug: string) {
  return runAction("organizations.leave", async () => {
    const context = await requireOrgActionContext(orgSlug);
    unwrap(await (await createClient()).rpc("leave_organization", { p_org: context.organization.id }));
    revalidatePath("/", "layout");
    redirect(APP_HOME);
  });
}

export async function transferOwnershipAction(orgSlug: string, memberId: string) {
  return runAction("organizations.transferOwnership", async () => {
    const member = parseInput(z.uuid(), memberId);
    const context = await requireOrgActionContext(orgSlug);
    unwrap(
      await (
        await createClient()
      ).rpc("transfer_ownership", { p_org: context.organization.id, p_member: member }),
    );
    revalidatePath(orgPath(orgSlug), "layout");
  });
}
