import type { Metadata } from "next";
import Link from "next/link";

import { BrandMark } from "@/components/brand";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { APP_HOME } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/modules/identity/application/session";
import {
  getInvitationByToken,
  type InvitationPreview,
} from "@/modules/organizations/persistence/invitations";
import { AcceptInvitationButton } from "@/modules/organizations/ui/accept-invitation-button";

export const metadata: Metadata = { title: "Invitation", referrer: "no-referrer" };

const TOKEN_PATTERN = /^[0-9a-f]{64}$/;

function unavailableMessage(invitation: InvitationPreview | null): { title: string; body: string } | null {
  if (!invitation)
    return {
      title: "Invitation not found",
      body: "This invitation link is invalid. Ask for a new invitation.",
    };
  switch (invitation.status) {
    case "pending":
      return null;
    case "accepted":
      return { title: "Invitation already used", body: "This invitation has already been accepted." };
    case "revoked":
      return {
        title: "Invitation revoked",
        body: "This invitation was revoked by an administrator. Ask for a new one.",
      };
    case "expired":
      return {
        title: "Invitation expired",
        body: "This invitation has expired. Ask the person who invited you to resend it.",
      };
    default: {
      const exhaustive: never = invitation.status;
      return exhaustive;
    }
  }
}

export default async function InvitePage({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  const user = await requireUser(`/invite/${token}`);
  const invitation = TOKEN_PATTERN.test(token)
    ? await getInvitationByToken(await createClient(), token)
    : null;
  const unavailable = unavailableMessage(invitation);

  return (
    <div className="bg-muted/40 min-h-svh">
      <div className="mx-auto max-w-md space-y-8 px-4 py-10">
        <BrandMark href={APP_HOME} />
        <Card>
          {unavailable || !invitation ? (
            <CardHeader>
              <CardTitle>{unavailable?.title}</CardTitle>
              <CardDescription>{unavailable?.body}</CardDescription>
            </CardHeader>
          ) : (
            <>
              <CardHeader>
                <CardTitle>Join {invitation.organization_name}</CardTitle>
                <CardDescription>
                  {invitation.inviter_name ? `${invitation.inviter_name} invited you` : "You were invited"} to
                  join {invitation.organization_name} on Cold Call Complex.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {invitation.email_matches ? (
                  <AcceptInvitationButton target={{ token }} className="w-full" />
                ) : (
                  <Alert variant="destructive">
                    <AlertTitle>Different email address</AlertTitle>
                    <AlertDescription>
                      This invitation was sent to {invitation.email_hint}, but you are signed in as{" "}
                      {user.email}. Sign out and sign in with the invited address, or ask for an invitation to{" "}
                      {user.email}.
                    </AlertDescription>
                  </Alert>
                )}
              </CardContent>
            </>
          )}
          <CardFooter className="justify-between gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href={APP_HOME}>Go to app</Link>
            </Button>
            <form action="/auth/signout" method="post">
              <Button type="submit" variant="ghost" size="sm">
                Sign out
              </Button>
            </form>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
