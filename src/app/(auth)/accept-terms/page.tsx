import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { APP_HOME } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/modules/identity/application/session";
import { hasAcceptedCurrentLegal, PRIVACY_VERSION, TERMS_VERSION } from "@/modules/identity/domain/legal";
import { listLegalAcceptances } from "@/modules/identity/persistence/profile";
import { AcceptTermsForm } from "@/modules/identity/ui/accept-terms-form";

export const metadata: Metadata = { title: "Review our terms" };

export default async function AcceptTermsPage() {
  const user = await requireUser("/accept-terms");
  const acceptances = await listLegalAcceptances(await createClient(), user.id);
  if (hasAcceptedCurrentLegal(acceptances)) redirect(APP_HOME);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Review our terms</CardTitle>
        <CardDescription>
          Please review and accept the current{" "}
          <Link href="/terms" target="_blank" className="underline underline-offset-4">
            Terms of Service
          </Link>{" "}
          (version {TERMS_VERSION}) and{" "}
          <Link href="/privacy" target="_blank" className="underline underline-offset-4">
            Privacy Policy
          </Link>{" "}
          (version {PRIVACY_VERSION}) to continue.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <AcceptTermsForm />
      </CardContent>
      <CardFooter className="justify-center">
        <form action="/auth/signout" method="post">
          <Button type="submit" variant="ghost" size="sm">
            Sign out
          </Button>
        </form>
      </CardFooter>
    </Card>
  );
}
