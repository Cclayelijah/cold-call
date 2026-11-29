import type { Metadata } from "next";
import Link from "next/link";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { getPublicEnv } from "@/lib/env";
import { safeNextPath } from "@/lib/routes";
import { OAuthButtons } from "@/modules/identity/ui/oauth-buttons";
import { SignInForm } from "@/modules/identity/ui/sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

const ERROR_MESSAGES: Record<string, string> = {
  link_invalid: "That link is invalid or has expired. Sign in, or request a new link.",
  reset_link_invalid: "That password reset link is invalid or has expired. Request a new one.",
  oauth_failed: "Sign-in with that provider did not complete. Please try again.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? safeNextPath(params.next) : undefined;
  const errorKey = typeof params.error === "string" ? params.error : undefined;
  const errorMessage = errorKey ? ERROR_MESSAGES[errorKey] : undefined;
  const env = getPublicEnv();
  const signupHref = next ? `/signup?next=${encodeURIComponent(next)}` : "/signup";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Sign in</CardTitle>
        <CardDescription>Welcome back. Sign in to continue to your workspace.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {errorMessage ? (
          <Alert variant="destructive">
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        ) : null}
        <SignInForm next={next} />
        <OAuthButtons
          google={env.NEXT_PUBLIC_AUTH_GOOGLE_ENABLED}
          microsoft={env.NEXT_PUBLIC_AUTH_MICROSOFT_ENABLED}
          next={next}
        />
      </CardContent>
      <CardFooter className="text-muted-foreground justify-center text-sm">
        New to Cold Call Complex?&nbsp;
        <Link href={signupHref} className="text-foreground font-medium underline-offset-4 hover:underline">
          Create an account
        </Link>
      </CardFooter>
    </Card>
  );
}
