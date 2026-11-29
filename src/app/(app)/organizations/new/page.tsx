import type { Metadata } from "next";
import Link from "next/link";

import { BrandMark } from "@/components/brand";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { APP_HOME } from "@/lib/routes";
import { requireUser } from "@/modules/identity/application/session";
import { NewOrganizationForm } from "@/modules/organizations/ui/new-organization-form";

export const metadata: Metadata = { title: "New organization" };

export default async function NewOrganizationPage() {
  await requireUser("/organizations/new");
  return (
    <div className="bg-muted/40 min-h-svh">
      <div className="mx-auto max-w-lg space-y-8 px-4 py-10">
        <BrandMark href={APP_HOME} />
        <Card>
          <CardHeader>
            <CardTitle>Create an organization</CardTitle>
            <CardDescription>
              You will be the owner. You can invite teammates once it is created.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <NewOrganizationForm />
          </CardContent>
        </Card>
        <p className="text-muted-foreground text-center text-sm">
          Waiting for an invitation?{" "}
          <Link href="/invitations" className="underline underline-offset-4">
            View pending invitations
          </Link>
        </p>
      </div>
    </div>
  );
}
