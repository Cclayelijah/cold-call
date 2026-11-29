"use client";

import { useAction } from "@/components/forms/use-action";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { resendConfirmationAction } from "@/modules/identity/application/auth-actions";

export function ResendConfirmationButton({ email }: { email: string }) {
  const { pending, run } = useAction();
  return (
    <Button
      type="button"
      variant="outline"
      className="w-full"
      disabled={pending}
      onClick={() =>
        run(() => resendConfirmationAction(email), {
          success: "If the account needs confirming, a new email is on its way.",
        })
      }
    >
      {pending ? <Spinner /> : null}
      Resend confirmation email
    </Button>
  );
}
