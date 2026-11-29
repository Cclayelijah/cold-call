"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { TextField } from "@/components/forms/form-field";
import { useAction } from "@/components/forms/use-action";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { requestPasswordResetAction, resetPasswordAction } from "@/modules/identity/application/auth-actions";
import { forgotPasswordSchema, resetPasswordSchema } from "@/modules/identity/domain/schemas";

export function ForgotPasswordForm() {
  const { pending, run } = useAction();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm<z.input<typeof forgotPasswordSchema>>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  if (sentTo) {
    return (
      <Alert role="status">
        <AlertDescription>
          If an account exists for <span className="text-foreground font-medium">{sentTo}</span>, a password
          reset link is on its way. It expires in one hour.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit((values) =>
        run(() => requestPasswordResetAction(values), { form, onSuccess: () => setSentTo(values.email) }),
      )}
    >
      <TextField
        control={form.control}
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
        autoFocus
      />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? <Spinner /> : null}
        Send reset link
      </Button>
    </form>
  );
}

export function ResetPasswordForm() {
  const { pending, run } = useAction();
  const form = useForm<z.input<typeof resetPasswordSchema>>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit((values) => run(() => resetPasswordAction(values), { form }))}
    >
      <FieldGroup>
        <TextField
          control={form.control}
          name="password"
          label="New password"
          type="password"
          autoComplete="new-password"
          description="At least 10 characters, including a letter and a number."
          autoFocus
        />
        <TextField
          control={form.control}
          name="confirmPassword"
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
        />
      </FieldGroup>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? <Spinner /> : null}
        Update password
      </Button>
    </form>
  );
}
