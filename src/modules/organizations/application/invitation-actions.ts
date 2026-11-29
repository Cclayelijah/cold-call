"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { assertFound, parseInput, runAction, unwrap, unwrapForField } from "@/lib/actions";
import { getPublicEnv } from "@/lib/env";
import { getRequestLogger } from "@/lib/request-context";
import { orgPath } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { getEmailProvider } from "@/integrations/email/providers";
import { invitationEmail } from "@/integrations/email/templates";
import { requireActionUser } from "@/modules/identity/application/session";
import { getProfile } from "@/modules/identity/persistence/profile";
import { type OrgContext, requireOrgActionContext } from "@/modules/organizations/application/context";
import { inviteMemberSchema } from "@/modules/organizations/domain/schemas";

const issuedInvitationSchema = z.object({
  invitation_id: z.uuid(),
  token: z.string().regex(/^[0-9a-f]{64}$/),
  expires_at: z.string(),
  email: z.string().optional(),
});

export interface IssuedInvitation {
  /** Shown once to the inviter so the link can be shared manually. */
  inviteUrl: string;
  emailDelivered: boolean;
  emailError: boolean;
}

async function deliverInvitation(
  context: OrgContext,
  email: string,
  token: string,
  expiresAt: string,
): Promise<IssuedInvitation> {
  const inviteUrl = `${getPublicEnv().NEXT_PUBLIC_SITE_URL}/invite/${token}`;
  const inviter = await getProfile(await createClient(), context.user.id);
  try {
    const delivery = await getEmailProvider().send(
      invitationEmail({
        to: email,
        organizationName: context.organization.name,
        inviterName: inviter?.display_name || context.user.email,
        acceptUrl: inviteUrl,
        expiresAt: new Date(expiresAt),
      }),
    );
    return { inviteUrl, emailDelivered: delivery.delivered, emailError: false };
  } catch (error) {
    // The invitation exists either way; the inviter can still share the link directly.
    (await getRequestLogger()).warn("invitation email failed", { error });
    return { inviteUrl, emailDelivered: false, emailError: true };
  }
}

export async function inviteMemberAction(orgSlug: string, input: z.input<typeof inviteMemberSchema>) {
  return runAction("invitations.create", async (): Promise<IssuedInvitation> => {
    const values = parseInput(inviteMemberSchema, input);
    const context = await requireOrgActionContext(orgSlug, "members.invite");
    const supabase = await createClient();
    const raw = unwrapForField(
      await supabase.rpc("create_invitation", {
        p_org: context.organization.id,
        p_email: values.email,
        p_role_ids: values.roleIds,
      }),
      "email",
    );
    const issued = issuedInvitationSchema.parse(raw);
    revalidatePath(orgPath(orgSlug, "settings", "members"));
    return deliverInvitation(context, values.email, issued.token, issued.expires_at);
  });
}

export async function resendInvitationAction(orgSlug: string, invitationId: string) {
  return runAction("invitations.resend", async (): Promise<IssuedInvitation> => {
    const id = parseInput(z.uuid(), invitationId);
    const context = await requireOrgActionContext(orgSlug, "members.invite");
    const raw = unwrap(await (await createClient()).rpc("regenerate_invitation", { p_invitation: id }));
    const issued = issuedInvitationSchema.required({ email: true }).parse(raw);
    revalidatePath(orgPath(orgSlug, "settings", "members"));
    return deliverInvitation(context, issued.email, issued.token, issued.expires_at);
  });
}

export async function revokeInvitationAction(orgSlug: string, invitationId: string) {
  return runAction("invitations.revoke", async () => {
    const id = parseInput(z.uuid(), invitationId);
    await requireOrgActionContext(orgSlug, "members.invite");
    unwrap(await (await createClient()).rpc("revoke_invitation", { p_invitation: id }));
    revalidatePath(orgPath(orgSlug, "settings", "members"));
  });
}

const tokenSchema = z.string().regex(/^[0-9a-f]{64}$/, "Invalid invitation link.");

export async function acceptInvitationAction(token: string) {
  return runAction("invitations.accept", async () => {
    const value = parseInput(tokenSchema, token);
    await requireActionUser();
    const slug = unwrap(await (await createClient()).rpc("accept_invitation", { p_token: value }));
    revalidatePath("/", "layout");
    redirect(orgPath(assertFound(slug)));
  });
}

export async function acceptInvitationByIdAction(invitationId: string) {
  return runAction("invitations.acceptById", async () => {
    const id = parseInput(z.uuid(), invitationId);
    await requireActionUser();
    const slug = unwrap(await (await createClient()).rpc("accept_invitation_by_id", { p_invitation: id }));
    revalidatePath("/", "layout");
    redirect(orgPath(assertFound(slug)));
  });
}
