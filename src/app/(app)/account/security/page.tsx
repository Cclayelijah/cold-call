import type { Metadata } from "next";

import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/modules/identity/application/session";
import { describeSecurityEvent, describeUserAgent } from "@/modules/identity/domain/user-agent";
import { getProfile } from "@/modules/identity/persistence/profile";
import {
  countRecoveryCodesRemaining,
  listMySecurityEvents,
  listMySessions,
} from "@/modules/identity/persistence/security";
import { ChangeEmailForm, ChangePasswordForm } from "@/modules/identity/ui/credential-forms";
import { MfaSettings } from "@/modules/identity/ui/mfa-settings";
import { SessionsList, type SessionView } from "@/modules/identity/ui/sessions-list";

export const metadata: Metadata = { title: "Security" };

export default async function AccountSecurityPage({ searchParams }: PageProps<"/account/security">) {
  const { mfa } = await searchParams;
  const user = await requireUser("/account/security");
  const supabase = await createClient();

  const [{ data: authData }, { data: factors }, sessions, recoveryCodesRemaining, events, profile] =
    await Promise.all([
      supabase.auth.getUser(),
      supabase.auth.mfa.listFactors(),
      listMySessions(supabase),
      countRecoveryCodesRemaining(supabase),
      listMySecurityEvents(supabase, user.id),
      getProfile(supabase, user.id),
    ]);
  const dateTime = new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: profile?.time_zone ?? "UTC",
  });

  const authUser = authData.user;
  const hasPassword = authUser?.identities?.some((identity) => identity.provider === "email") ?? false;
  const verifiedFactor = factors?.totp.find((factor) => factor.status === "verified") ?? null;

  const sessionViews: SessionView[] = sessions.map((session) => ({
    id: session.id,
    device: describeUserAgent(session.user_agent),
    ip: session.ip,
    lastActive: dateTime.format(new Date(session.refreshed_at ?? session.updated_at ?? session.created_at)),
    isCurrent: session.is_current,
    verified: session.aal === "aal2",
  }));

  return (
    <>
      <PageHeader
        title="Security"
        description="Sign-in methods, two-step verification and active sessions."
      />

      {mfa === "reset" ? (
        <Alert variant="destructive">
          <AlertTitle>Your authenticator was removed</AlertTitle>
          <AlertDescription>
            You signed in with a recovery code. Set up two-step verification again to keep your account
            protected.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Two-step verification</CardTitle>
          <CardDescription>Require a code from your authenticator app when signing in.</CardDescription>
        </CardHeader>
        <CardContent>
          <MfaSettings
            factorId={verifiedFactor?.id ?? null}
            sessionIsAal2={user.aal === "aal2"}
            recoveryCodesRemaining={recoveryCodesRemaining}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Password</CardTitle>
          <CardDescription>
            {hasPassword
              ? "Changing your password keeps you signed in on this device."
              : "You sign in with a connected provider. Use “Forgot password” on the sign-in page to add a password."}
          </CardDescription>
        </CardHeader>
        {hasPassword ? (
          <CardContent>
            <ChangePasswordForm />
          </CardContent>
        ) : null}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Email address</CardTitle>
          <CardDescription>Currently {user.email}.</CardDescription>
        </CardHeader>
        <CardContent>
          <ChangeEmailForm currentEmail={user.email} pendingEmail={authUser?.new_email ?? null} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Sessions</CardTitle>
          <CardDescription>Devices currently signed in to your account.</CardDescription>
        </CardHeader>
        <CardContent>
          <SessionsList sessions={sessionViews} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent security activity</CardTitle>
          <CardDescription>The last 20 account events.</CardDescription>
        </CardHeader>
        <CardContent>
          {events.length === 0 ? (
            <p className="text-muted-foreground text-sm">No activity recorded yet.</p>
          ) : (
            <ul className="divide-y text-sm">
              {events.map((event) => (
                <li key={event.id} className="flex justify-between gap-4 py-2">
                  <span>{describeSecurityEvent(event.action)}</span>
                  <time className="text-muted-foreground" dateTime={event.created_at}>
                    {dateTime.format(new Date(event.created_at))}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
