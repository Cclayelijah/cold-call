"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { TextField } from "@/components/forms/form-field";
import { useAction } from "@/components/forms/use-action";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { resendConfirmationAction, signInAction } from "@/modules/identity/application/auth-actions";
import { signInSchema } from "@/modules/identity/domain/schemas";

type Values = z.input<typeof signInSchema>;

export function SignInForm({ next }: { next?: string }) {
  const { pending, run } = useAction();
  const resend = useAction();
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<Values>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null);
    setUnconfirmedEmail(null);
    run(() => signInAction(values, next), {
      onSuccess: (data) => {
        if (data.emailNotConfirmed) setUnconfirmedEmail(values.email);
      },
      onError: (error) => {
        if (!error.fieldErrors) setFormError(error.message);
      },
      form,
      inlineErrors: true,
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {formError ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}
      {unconfirmedEmail ? (
        <Alert role="status">
          <AlertDescription className="flex flex-wrap items-center gap-2">
            Your email address is not confirmed yet.
            <Button
              type="button"
              variant="link"
              size="sm"
              className="h-auto p-0"
              disabled={resend.pending}
              onClick={() =>
                resend.run(() => resendConfirmationAction(unconfirmedEmail), {
                  success: "Confirmation email sent.",
                })
              }
            >
              Resend confirmation email
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
      <FieldGroup>
        <TextField
          control={form.control}
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          autoFocus
        />
        <TextField
          control={form.control}
          name="password"
          label="Password"
          type="password"
          autoComplete="current-password"
        />
      </FieldGroup>
      <div className="flex justify-end">
        <Link
          href="/forgot-password"
          className="text-muted-foreground text-sm underline-offset-4 hover:underline"
        >
          Forgot password?
        </Link>
      </div>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? <Spinner /> : null}
        Sign in
      </Button>
    </form>
  );
}
