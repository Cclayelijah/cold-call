"use server";

import type { AuthError } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import type { z } from "zod";

import { parseInput, runAction } from "@/lib/actions";
import { getPublicEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { getRequestLogger } from "@/lib/request-context";
import { APP_HOME, safeNextPath } from "@/lib/routes";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { requireActionUser } from "@/modules/identity/application/session";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/modules/identity/domain/legal";
import { hashRecoveryCode } from "@/modules/identity/domain/recovery-codes";
import {
  emailSchema,
  forgotPasswordSchema,
  recoveryCodeSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  totpCodeSchema,
} from "@/modules/identity/domain/schemas";

function authFailure(error: AuthError, fallback: string): AppError {
  switch (error.code) {
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return new AppError("RATE_LIMITED", "Too many attempts. Please wait a minute and try again.");
    case "weak_password":
      return new AppError("VALIDATION", "Choose a stronger password.", {
        fieldErrors: {
          password: ["Choose a stronger password: at least 10 characters with letters and numbers."],
        },
      });
    case "same_password":
      return new AppError("VALIDATION", "Choose a password different from your current one.", {
        fieldErrors: { password: ["Choose a password different from your current one."] },
      });
    default:
      return new AppError("VALIDATION", fallback, { cause: error });
  }
}

async function recordEvent(action: string, metadata: Record<string, string | boolean> = {}) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_user_event", { p_action: action, p_metadata: metadata });
  if (error) (await getRequestLogger()).warn("could not record user event", { action, error });
}

export async function signInAction(input: z.input<typeof signInSchema>, next?: string) {
  return runAction("auth.signIn", async (): Promise<{ emailNotConfirmed: true }> => {
    const values = parseInput(signInSchema, input);
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword(values);
    if (error) {
      if (error.code === "email_not_confirmed") return { emailNotConfirmed: true };
      if (error.code === "invalid_credentials")
        throw new AppError("VALIDATION", "Incorrect email or password.");
      throw authFailure(error, "Sign-in failed. Please try again.");
    }
    await recordEvent("auth.signed_in", { method: "password" });
    const destination = safeNextPath(next, APP_HOME);
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
      redirect(`/mfa?next=${encodeURIComponent(destination)}`);
    }
    redirect(destination);
  });
}

export async function signUpAction(input: z.input<typeof signUpSchema>) {
  return runAction("auth.signUp", async () => {
    const values = parseInput(signUpSchema, input);
    const supabase = await createClient();
    const { error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        emailRedirectTo: `${getPublicEnv().NEXT_PUBLIC_SITE_URL}/app`,
        // Recorded as the signup-time legal acceptance by the handle_new_user trigger; never used for authorization.
        data: {
          display_name: values.displayName,
          time_zone: values.timeZone,
          terms_version: TERMS_VERSION,
          privacy_version: PRIVACY_VERSION,
        },
      },
    });
    if (error) throw authFailure(error, "We could not create your account. Please try again.");
    // Supabase answers the same way for new and existing emails, so the response does not reveal accounts.
    redirect(`/verify-email?email=${encodeURIComponent(values.email)}`);
  });
}

export async function resendConfirmationAction(email: string) {
  return runAction("auth.resendConfirmation", async () => {
    const address = parseInput(emailSchema, email);
    const supabase = await createClient();
    const { error } = await supabase.auth.resend({ type: "signup", email: address });
    if (error) throw authFailure(error, "We could not send the email. Please try again shortly.");
  });
}

export async function requestPasswordResetAction(input: z.input<typeof forgotPasswordSchema>) {
  return runAction("auth.requestPasswordReset", async () => {
    const values = parseInput(forgotPasswordSchema, input);
    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(values.email, {
      redirectTo: `${getPublicEnv().NEXT_PUBLIC_SITE_URL}/reset-password`,
    });
    if (error && (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit")) {
      throw authFailure(error, "");
    }
    // Other failures are not reported so the form never reveals whether an account exists.
    if (error) (await getRequestLogger()).warn("password reset request failed", { error });
  });
}

export async function resetPasswordAction(input: z.input<typeof resetPasswordSchema>) {
  return runAction("auth.resetPassword", async () => {
    const values = parseInput(resetPasswordSchema, input);
    await requireActionUser();
    const supabase = await createClient();
    const { error } = await supabase.auth.updateUser({ password: values.password });
    if (error) throw authFailure(error, "We could not update your password. Request a new reset link.");
    await recordEvent("auth.password_changed", { via: "recovery" });
    redirect(APP_HOME);
  });
}

export async function verifyMfaAction(code: string, next?: string) {
  return runAction("auth.verifyMfa", async () => {
    const totp = parseInput(totpCodeSchema, code);
    await requireActionUser();
    const supabase = await createClient();
    const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
    if (listError) throw listError;
    const factor = factors.totp.find((candidate) => candidate.status === "verified");
    if (!factor) throw new AppError("NOT_FOUND", "No authenticator is set up for this account.");
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: totp });
    if (error) {
      if (error.code === "mfa_verification_failed" || error.code === "mfa_challenge_expired") {
        throw new AppError("VALIDATION", "That code is not valid. Check your authenticator and try again.", {
          fieldErrors: { code: ["Invalid or expired code."] },
        });
      }
      throw authFailure(error, "Verification failed. Please try again.");
    }
    await recordEvent("auth.mfa_verified");
    redirect(safeNextPath(next, APP_HOME));
  });
}

const RECOVERY_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const RECOVERY_MAX_FAILURES = 5;

/**
 * Signs in with a single-use recovery code when the authenticator is unavailable. The code is checked
 * server-side with the service role (hashes are never readable by clients), marked used, and the user's
 * TOTP factors are removed so they can enroll a new authenticator.
 */
export async function redeemRecoveryCodeAction(code: string) {
  return runAction("auth.redeemRecoveryCode", async () => {
    const recoveryCode = parseInput(recoveryCodeSchema, code);
    const user = await requireActionUser();
    const admin = createAdminClient();

    const since = new Date(Date.now() - RECOVERY_ATTEMPT_WINDOW_MS).toISOString();
    const { count: recentFailures, error: countError } = await admin
      .from("audit_logs")
      .select("id", { count: "exact", head: true })
      .eq("actor_user_id", user.id)
      .eq("action", "auth.recovery_code_failed")
      .gte("created_at", since);
    if (countError) throw countError;
    if ((recentFailures ?? 0) >= RECOVERY_MAX_FAILURES) {
      throw new AppError("RATE_LIMITED", "Too many failed attempts. Wait 15 minutes and try again.");
    }

    const codeHash = await hashRecoveryCode(recoveryCode);
    const { data: used, error: useError } = await admin
      .from("mfa_recovery_codes")
      .update({ used_at: new Date().toISOString() })
      .eq("user_id", user.id)
      .eq("code_hash", codeHash)
      .is("used_at", null)
      .select("id");
    if (useError) throw useError;

    if (!used || used.length === 0) {
      await admin.from("audit_logs").insert({
        actor_user_id: user.id,
        action: "auth.recovery_code_failed",
        target_type: "user",
        target_id: user.id,
      });
      throw new AppError("VALIDATION", "That recovery code is not valid or was already used.", {
        fieldErrors: { code: ["Invalid or already used recovery code."] },
      });
    }

    const { data: factors, error: factorsError } = await admin.auth.admin.mfa.listFactors({
      userId: user.id,
    });
    if (factorsError) throw factorsError;
    for (const factor of factors.factors) {
      const { error } = await admin.auth.admin.mfa.deleteFactor({ id: factor.id, userId: user.id });
      if (error) throw error;
    }
    await admin.from("mfa_recovery_codes").delete().eq("user_id", user.id);
    await admin.from("audit_logs").insert({
      actor_user_id: user.id,
      action: "auth.recovery_code_used",
      target_type: "user",
      target_id: user.id,
    });
    await admin.from("notifications").insert({
      user_id: user.id,
      type: "security.mfa_reset",
      title: "A recovery code was used to sign in",
      body: "Your authenticator was removed. Set up multi-factor authentication again.",
      link_path: "/account/security",
    });

    // Refresh the session so it no longer carries the removed factor.
    const supabase = await createClient();
    await supabase.auth.refreshSession();
    redirect("/account/security?mfa=reset");
  });
}

export async function acceptLegalAction() {
  return runAction("auth.acceptLegal", async () => {
    await requireActionUser();
    const supabase = await createClient();
    const { error } = await supabase.rpc("accept_legal_documents", {
      p_terms_version: TERMS_VERSION,
      p_privacy_version: PRIVACY_VERSION,
    });
    if (error) throw error;
    redirect(APP_HOME);
  });
}

export async function signInWithOAuthAction(provider: "google" | "azure", next?: string) {
  return runAction("auth.signInWithOAuth", async () => {
    const env = getPublicEnv();
    const enabled =
      provider === "google" ? env.NEXT_PUBLIC_AUTH_GOOGLE_ENABLED : env.NEXT_PUBLIC_AUTH_MICROSOFT_ENABLED;
    if (!enabled) throw new AppError("FORBIDDEN", "This sign-in method is not enabled.");
    const supabase = await createClient();
    const callback = new URL("/auth/callback", env.NEXT_PUBLIC_SITE_URL);
    callback.searchParams.set("next", safeNextPath(next, APP_HOME));
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: callback.toString(), scopes: provider === "azure" ? "email" : undefined },
    });
    if (error || !data.url)
      throw new AppError("INTERNAL", "Could not start sign-in with this provider.", { cause: error });
    redirect(data.url);
  });
}
