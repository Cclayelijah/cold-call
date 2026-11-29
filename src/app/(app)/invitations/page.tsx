import { MailOpen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { BrandMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { APP_HOME } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/modules/identity/application/session";
import { listMyInvitations } from "@/modules/organizations/persistence/invitations";
import { AcceptInvitationButton } from "@/modules/organizations/ui/accept-invitation-button";

export const metadata: Metadata = { title: "Invitations" };

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

export default async function InvitationsPage() {
  const user = await requireUser("/invitations");
  const invitations = await listMyInvitations(await createClient());

  return (
    <div className="bg-muted/40 min-h-svh">
      <div className="mx-auto max-w-2xl space-y-8 px-4 py-10">
        <BrandMark href={APP_HOME} />
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">Pending invitations</h1>
          <p className="text-muted-foreground text-sm">Invitations sent to {user.email}.</p>
        </div>
        {invitations.length === 0 ? (
          <Empty className="bg-background border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <MailOpen />
              </EmptyMedia>
              <EmptyTitle>No pending invitations</EmptyTitle>
              <EmptyDescription>
                Ask an administrator to invite {user.email}, or create your own organization.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button asChild>
                <Link href="/organizations/new">Create an organization</Link>
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <div className="grid gap-4">
            {invitations.map((invitation) => (
              <Card key={invitation.invitation_id}>
                <CardHeader>
                  <CardTitle>{invitation.organization_name}</CardTitle>
                  <CardDescription>
                    {invitation.inviter_name ? `Invited by ${invitation.inviter_name}. ` : null}
                    Expires {dateFormat.format(new Date(invitation.expires_at))}.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <AcceptInvitationButton target={{ invitationId: invitation.invitation_id }} />
                </CardContent>
              </Card>
            ))}
            <p className="text-muted-foreground text-center text-sm">
              Prefer to start fresh?{" "}
              <Link href="/organizations/new" className="underline underline-offset-4">
                Create an organization
              </Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
