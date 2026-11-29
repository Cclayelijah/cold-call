import { Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { orgPath } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/modules/identity/application/session";
import { DeleteAccountForm } from "@/modules/identity/ui/delete-account-form";

export const metadata: Metadata = { title: "Privacy & data" };

interface DeletionBlocker {
  organization_id: string;
  name: string;
  slug: string;
}

export default async function AccountPrivacyPage() {
  const user = await requireUser("/account/privacy");
  const supabase = await createClient();
  const [{ data: blockersData }, { data: authData }] = await Promise.all([
    supabase.rpc("account_deletion_blockers"),
    supabase.auth.getUser(),
  ]);
  const blockers = (blockersData as DeletionBlocker[] | null) ?? [];
  const requirePassword =
    authData.user?.identities?.some((identity) => identity.provider === "email") ?? false;

  return (
    <>
      <PageHeader title="Privacy & data" description="Download your data or delete your account." />
      <Card>
        <CardHeader>
          <CardTitle>Export your data</CardTitle>
          <CardDescription>
            A JSON file with your profile, memberships, sessions, notifications and account security history.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" asChild>
            <a href="/account/export" download>
              <Download />
              Download my data
            </a>
          </Button>
        </CardContent>
      </Card>
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle>Delete account</CardTitle>
          <CardDescription>
            Deleting your account signs you out everywhere, removes your profile and memberships, and cannot
            be undone. Organization records you created (such as audit history) remain with those
            organizations.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {blockers.length > 0 ? (
            <Alert variant="destructive">
              <AlertTitle>Transfer ownership first</AlertTitle>
              <AlertDescription>
                <p>
                  You are the only owner of these organizations. Transfer ownership or add another owner
                  before deleting your account:
                </p>
                <ul className="mt-2 list-disc pl-5">
                  {blockers.map((blocker) => (
                    <li key={blocker.organization_id}>
                      <Link href={orgPath(blocker.slug, "settings")} className="underline underline-offset-4">
                        {blocker.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          ) : (
            <DeleteAccountForm email={user.email} requirePassword={requirePassword} />
          )}
        </CardContent>
      </Card>
    </>
  );
}
