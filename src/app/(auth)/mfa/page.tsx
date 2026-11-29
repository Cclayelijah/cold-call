import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { APP_HOME, safeNextPath } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/modules/identity/application/session";
import { MfaChallenge } from "@/modules/identity/ui/mfa-challenge";

export const metadata: Metadata = { title: "Two-step verification" };

export default async function MfaPage({ searchParams }: PageProps<"/mfa">) {
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : undefined, APP_HOME);
  const user = await requireUser(`/mfa?next=${encodeURIComponent(next)}`);

  const supabase = await createClient();
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (!aal || aal.nextLevel !== "aal2" || aal.currentLevel === "aal2") redirect(next);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Two-step verification</CardTitle>
        <CardDescription>
          Signed in as <span className="text-foreground font-medium">{user.email}</span>. Confirm it is you to
          continue.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <MfaChallenge next={next} />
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
