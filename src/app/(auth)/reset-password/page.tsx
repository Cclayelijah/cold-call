import type { Metadata } from "next";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/modules/identity/application/session";
import { ResetPasswordForm } from "@/modules/identity/ui/password-reset-forms";

export const metadata: Metadata = { title: "Choose a new password" };

/** Reached through the recovery email link, which signs the user in with a recovery session. */
export default async function ResetPasswordPage() {
  const user = await requireUser("/reset-password");
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Choose a new password</CardTitle>
        <CardDescription>
          Set a new password for <span className="text-foreground font-medium">{user.email}</span>.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ResetPasswordForm />
      </CardContent>
    </Card>
  );
}
