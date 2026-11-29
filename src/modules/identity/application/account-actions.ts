"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { parseInput, runAction, unwrap } from "@/lib/actions";
import { getPublicEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { getRequestLogger } from "@/lib/request-context";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { requireActionUser } from "@/modules/identity/application/session";
import { generateRecoveryCodes, hashRecoveryCode } from "@/modules/identity/domain/recovery-codes";
import {
  changeEmailSchema,
  changePasswordSchema,
  notificationPreferencesSchema,
  profileSchema,
  totpCodeSchema,
} from "@/modules/identity/domain/schemas";
import { getProfile, updateProfile } from "@/modules/identity/persistence/profile";

async function recordEvent(action: string, metadata: Record<string, string | boolean> = {}) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_user_event", { p_action: action, p_metadata: metadata });
  if (error) (await getRequestLogger()).warn("could not record user event", { action, error });
}

function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone });
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------------------------
// Profile and preferences
// ---------------------------------------------------------------------------------------------

export async function updateProfileAction(input: z.input<typeof profileSchema>) {
  return runAction("account.updateProfile", async () => {
    const values = parseInput(profileSchema, input);
    if (!isValidTimeZone(values.timeZone)) {
      throw new AppError("VALIDATION", "Choose a valid time zone.", {
        fieldErrors: { timeZone: ["Unknown time zone."] },
      });
    }
    const user = await requireActionUser();
    await updateProfile(await createClient(), user.id, {
      display_name: values.displayName,
      time_zone: values.timeZone,
      locale: values.locale,
    });
    await recordEvent("account.profile_updated");
    revalidatePath("/", "layout");
  });
}

const avatarPathSchema = z.string().regex(/^[0-9a-f-]{36}\/avatar-\d{10,16}\.(png|jpe?g|webp|gif)$/);

/** Called after the browser uploaded the file; storage RLS already restricted the upload to the user's folder. */
export async function setAvatarAction(path: string | null) {
  return runAction("account.setAvatar", async () => {
    const user = await requireActionUser();
    const supabase = await createClient();
    const nextPath = path === null ? null : parseInput(avatarPathSchema, path);
    if (nextPath && !nextPath.startsWith(`${user.id}/`))
      throw new AppError("FORBIDDEN", "Invalid avatar path.");
    const profile = await getProfile(supabase, user.id);
    await updateProfile(supabase, user.id, { avatar_path: nextPath });
    if (profile?.avatar_path && profile.avatar_path !== nextPath) {
      await supabase.storage.from("avatars").remove([profile.avatar_path]);
    }
    await recordEvent("account.profile_updated", { field: "avatar" });
    revalidatePath("/", "layout");
  });
}

export async function updateNotificationPreferencesAction(
  input: z.input<typeof notificationPreferencesSchema>,
) {
  return runAction("account.updatePreferences", async () => {
    const values = parseInput(notificationPreferencesSchema, input);
    const user = await requireActionUser();
    await updateProfile(await createClient(), user.id, { notification_preferences: values });
    await recordEvent("account.preferences_updated");
  });
}

// ---------------------------------------------------------------------------------------------
// Password and email
// ---------------------------------------------------------------------------------------------

export async function changePasswordAction(input: z.input<typeof changePasswordSchema>) {
  return runAction("account.changePassword", async () => {
    const values = parseInput(changePasswordSchema, input);
    await requireActionUser();
    const supabase = await createClient();
    const { error } = await supabase.auth.updateUser({
      password: values.password,
      current_password: values.currentPassword,
    });
    if (error) {
      if (
        error.code === "invalid_credentials" ||
        error.code === "current_password_mismatch" ||
        error.code === "current_password_required"
      ) {
        throw new AppError("VALIDATION", "Your current password is incorrect.", {
          fieldErrors: { currentPassword: ["Incorrect password."] },
        });
      }
      if (error.code === "same_password") {
        throw new AppError("VALIDATION", "Choose a different password.", {
          fieldErrors: { password: ["Choose a different password."] },
        });
      }
      if (error.code === "weak_password") {
        throw new AppError("VALIDATION", "Choose a stronger password.", {
          fieldErrors: { password: ["Password is too weak."] },
        });
      }
      if (error.code === "insufficient_aal") {
        throw new AppError("MFA_REQUIRED", "Verify your authenticator before changing your password.");
      }
      throw new AppError("INTERNAL", "We could not change your password.", { cause: error });
    }
    await recordEvent("auth.password_changed", { via: "settings" });
  });
}

export async function changeEmailAction(input: z.input<typeof changeEmailSchema>) {
  return runAction("account.changeEmail", async () => {
    const values = parseInput(changeEmailSchema, input);
    const user = await requireActionUser();
    if (values.email === user.email.toLowerCase()) {
      throw new AppError("VALIDATION", "That is already your email address.", {
        fieldErrors: { email: ["Enter a different address."] },
      });
    }
    const supabase = await createClient();
    const { error } = await supabase.auth.updateUser(
      { email: values.email },
      { emailRedirectTo: `${getPublicEnv().NEXT_PUBLIC_SITE_URL}/account/security` },
    );
    if (error) {
      if (error.code === "email_exists") {
        throw new AppError("CONFLICT", "That email address is already in use.", {
          fieldErrors: { email: ["Already in use."] },
        });
      }
      if (error.code === "over_email_send_rate_limit")
        throw new AppError("RATE_LIMITED", "Too many emails sent. Try again later.");
      throw new AppError("INTERNAL", "We could not start the email change.", { cause: error });
    }
    await recordEvent("auth.email_change_requested");
  });
}

// ---------------------------------------------------------------------------------------------
// Multi-factor authentication
// ---------------------------------------------------------------------------------------------

export interface TotpEnrollment {
  factorId: string;
  qrCode: string;
  secret: string;
}

export async function startTotpEnrollmentAction() {
  return runAction("account.startTotpEnrollment", async (): Promise<TotpEnrollment> => {
    await requireActionUser();
    const supabase = await createClient();
    const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
    if (listError) throw listError;
    if (factors.totp.some((factor) => factor.status === "verified")) {
      throw new AppError(
        "CONFLICT",
        "An authenticator is already set up. Remove it before adding a new one.",
      );
    }
    for (const factor of factors.all.filter((candidate) => candidate.status === "unverified")) {
      await supabase.auth.mfa.unenroll({ factorId: factor.id });
    }
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: `Authenticator ${Date.now()}`,
    });
    if (error) throw new AppError("INTERNAL", "Could not start authenticator setup.", { cause: error });
    return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
  });
}

async function issueRecoveryCodes(): Promise<string[]> {
  const supabase = await createClient();
  const codes = generateRecoveryCodes();
  const hashes = await Promise.all(codes.map((code) => hashRecoveryCode(code)));
  unwrap(await supabase.rpc("replace_recovery_codes", { p_code_hashes: hashes }));
  return codes;
}

/** Verifies the new factor (upgrading the session to AAL2) and returns recovery codes, shown once. */
export async function confirmTotpEnrollmentAction(factorId: string, code: string) {
  return runAction("account.confirmTotpEnrollment", async () => {
    const id = parseInput(z.uuid(), factorId);
    const totp = parseInput(totpCodeSchema, code);
    await requireActionUser();
    const supabase = await createClient();
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: id, code: totp });
    if (error) {
      throw new AppError(
        "VALIDATION",
        "That code is not valid. Check the time on your device and try again.",
        {
          fieldErrors: { code: ["Invalid or expired code."] },
        },
      );
    }
    await recordEvent("auth.mfa_enrolled");
    const recoveryCodes = await issueRecoveryCodes();
    revalidatePath("/account/security");
    return { recoveryCodes };
  });
}

export async function regenerateRecoveryCodesAction() {
  return runAction("account.regenerateRecoveryCodes", async () => {
    await requireActionUser();
    const recoveryCodes = await issueRecoveryCodes();
    revalidatePath("/account/security");
    return { recoveryCodes };
  });
}

export async function unenrollTotpAction(factorId: string) {
  return runAction("account.unenrollTotp", async () => {
    const id = parseInput(z.uuid(), factorId);
    const user = await requireActionUser();
    if (user.aal !== "aal2")
      throw new AppError("MFA_REQUIRED", "Verify your authenticator before removing it.");
    const supabase = await createClient();
    const { error } = await supabase.auth.mfa.unenroll({ factorId: id });
    if (error) throw new AppError("INTERNAL", "Could not remove the authenticator.", { cause: error });
    await createAdminClient().from("mfa_recovery_codes").delete().eq("user_id", user.id);
    await recordEvent("auth.mfa_unenrolled");
    await supabase.auth.refreshSession();
    revalidatePath("/account/security");
  });
}

// ---------------------------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------------------------

export async function revokeSessionAction(sessionId: string) {
  return runAction("account.revokeSession", async () => {
    const id = parseInput(z.uuid(), sessionId);
    await requireActionUser();
    unwrap(await (await createClient()).rpc("revoke_my_session", { p_session: id }));
    revalidatePath("/account/security");
  });
}

export async function signOutOtherSessionsAction() {
  return runAction("account.signOutOthers", async () => {
    await requireActionUser();
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut({ scope: "others" });
    if (error) throw new AppError("INTERNAL", "Could not sign out other sessions.", { cause: error });
    await recordEvent("auth.other_sessions_revoked");
    revalidatePath("/account/security");
  });
}

// ---------------------------------------------------------------------------------------------
// Account deletion
// ---------------------------------------------------------------------------------------------

const deleteAccountSchema = z.object({
  confirmation: z.string().trim(),
  password: z.string().max(72).optional(),
});

export async function deleteAccountAction(input: z.input<typeof deleteAccountSchema>) {
  return runAction("account.delete", async () => {
    const values = parseInput(deleteAccountSchema, input);
    const user = await requireActionUser();
    if (values.confirmation.toLowerCase() !== user.email.toLowerCase()) {
      throw new AppError("VALIDATION", "Type your email address to confirm.", {
        fieldErrors: { confirmation: ["Does not match your email address."] },
      });
    }

    const supabase = await createClient();
    const { data: blockers, error: blockersError } = await supabase.rpc("account_deletion_blockers");
    if (blockersError) throw blockersError;
    if (Array.isArray(blockers) && blockers.length > 0) {
      throw new AppError(
        "LAST_OWNER",
        "Transfer ownership or archive the organizations you solely own before deleting your account.",
      );
    }

    const { data: authUser, error: userError } = await supabase.auth.getUser();
    if (userError || !authUser.user)
      throw new AppError("UNAUTHENTICATED", "Your session has expired. Please sign in again.");
    const hasPassword = authUser.user.identities?.some((identity) => identity.provider === "email") ?? false;
    if (hasPassword) {
      if (!values.password) {
        throw new AppError("VALIDATION", "Enter your password to confirm.", {
          fieldErrors: { password: ["Required."] },
        });
      }
      const { error } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: values.password,
      });
      if (error)
        throw new AppError("VALIDATION", "Incorrect password.", {
          fieldErrors: { password: ["Incorrect password."] },
        });
    }

    const admin = createAdminClient();
    const { data: request, error: requestError } = await admin
      .from("account_deletion_requests")
      .insert({ user_id: user.id })
      .select("id")
      .single();
    if (requestError) throw requestError;

    const profile = await getProfile(supabase, user.id);
    if (profile?.avatar_path) await admin.storage.from("avatars").remove([profile.avatar_path]);

    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteError) {
      await admin
        .from("account_deletion_requests")
        .update({ status: "failed", failure_reason: deleteError.message.slice(0, 500) })
        .eq("id", request.id);
      throw new AppError("INTERNAL", "We could not delete your account. Please contact support.", {
        cause: deleteError,
      });
    }
    await admin
      .from("account_deletion_requests")
      .update({ status: "completed", completed_at: new Date().toISOString() })
      .eq("id", request.id);
    await admin
      .from("audit_logs")
      .insert({ actor_user_id: user.id, action: "account.deleted", target_type: "user", target_id: user.id });

    await supabase.auth.signOut({ scope: "local" });
    redirect("/?account=deleted");
  });
}

export async function completeOnboardingAction() {
  return runAction("account.completeOnboarding", async () => {
    await requireActionUser();
    unwrap(await (await createClient()).rpc("complete_onboarding"));
  });
}
