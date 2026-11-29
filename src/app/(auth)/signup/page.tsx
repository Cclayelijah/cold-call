import type { Metadata } from "next";
import Link from "next/link";

import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { getPublicEnv } from "@/lib/env";
import { safeNextPath } from "@/lib/routes";
import { OAuthButtons } from "@/modules/identity/ui/oauth-buttons";
import { SignUpForm } from "@/modules/identity/ui/sign-up-form";

export const metadata: Metadata = { title: "Create account" };

export default async function SignUpPage({ searchParams }: PageProps<"/signup">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? safeNextPath(params.next) : undefined;
  const env = getPublicEnv();
  const loginHref = next ? `/login?next=${encodeURIComponent(next)}` : "/login";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Create your account</CardTitle>
        <CardDescription>Prospect. Connect. Convert. Scale.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <SignUpForm />
        <OAuthButtons
          google={env.NEXT_PUBLIC_AUTH_GOOGLE_ENABLED}
          microsoft={env.NEXT_PUBLIC_AUTH_MICROSOFT_ENABLED}
          next={next}
        />
      </CardContent>
      <CardFooter className="text-muted-foreground justify-center text-sm">
        Already have an account?&nbsp;
        <Link href={loginHref} className="text-foreground font-medium underline-offset-4 hover:underline">
          Sign in
        </Link>
      </CardFooter>
    </Card>
  );
}
