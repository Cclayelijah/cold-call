import { MailCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { emailSchema } from "@/modules/identity/domain/schemas";
import { ResendConfirmationButton } from "@/modules/identity/ui/resend-confirmation-button";

export const metadata: Metadata = { title: "Confirm your email" };

export default async function VerifyEmailPage({ searchParams }: PageProps<"/verify-email">) {
  const params = await searchParams;
  const parsed = emailSchema.safeParse(params.email);
  const email = parsed.success ? parsed.data : null;

  return (
    <Card>
      <CardHeader className="items-center text-center">
        <MailCheck className="text-primary mx-auto size-10" aria-hidden />
        <CardTitle className="text-xl">Check your inbox</CardTitle>
        <CardDescription>
          {email ? (
            <>
              We sent a confirmation link to <span className="text-foreground font-medium">{email}</span>.
            </>
          ) : (
            "We sent you a confirmation link."
          )}{" "}
          Open it to activate your account. The link expires in 24 hours.
        </CardDescription>
      </CardHeader>
      {email ? (
        <CardContent>
          <ResendConfirmationButton email={email} />
        </CardContent>
      ) : null}
      <CardFooter className="justify-center text-sm">
        <Link href="/login" className="text-muted-foreground underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </CardFooter>
    </Card>
  );
}
