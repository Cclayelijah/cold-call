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
import { changeEmailAction, changePasswordAction } from "@/modules/identity/application/account-actions";
import { changeEmailSchema, changePasswordSchema } from "@/modules/identity/domain/schemas";

export function ChangePasswordForm() {
  const { pending, run } = useAction();
  const form = useForm<z.input<typeof changePasswordSchema>>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", password: "", confirmPassword: "" },
  });
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit((values) =>
        run(() => changePasswordAction(values), {
          form,
          success: "Password changed.",
          onSuccess: () => form.reset(),
        }),
      )}
    >
      <FieldGroup>
        <TextField
          control={form.control}
          name="currentPassword"
          label="Current password"
          type="password"
          autoComplete="current-password"
        />
        <TextField
          control={form.control}
          name="password"
          label="New password"
          type="password"
          autoComplete="new-password"
          description="At least 10 characters, including a letter and a number."
        />
        <TextField
          control={form.control}
          name="confirmPassword"
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
        />
      </FieldGroup>
      <Button type="submit" disabled={pending}>
        {pending ? <Spinner /> : null}
        Change password
      </Button>
    </form>
  );
}

export function ChangeEmailForm({
  currentEmail,
  pendingEmail,
}: {
  currentEmail: string;
  pendingEmail: string | null;
}) {
  const { pending, run } = useAction();
  const [requested, setRequested] = useState<string | null>(pendingEmail);
  const form = useForm<z.input<typeof changeEmailSchema>>({
    resolver: zodResolver(changeEmailSchema),
    defaultValues: { email: "" },
  });
  return (
    <div className="space-y-4">
      {requested ? (
        <Alert role="status">
          <AlertDescription>
            Confirmation links were sent to {currentEmail} and {requested}. Your email changes after you
            confirm from both addresses.
          </AlertDescription>
        </Alert>
      ) : null}
      <form
        noValidate
        className="space-y-4"
        onSubmit={form.handleSubmit((values) =>
          run(() => changeEmailAction(values), {
            form,
            onSuccess: () => {
              setRequested(values.email);
              form.reset();
            },
          }),
        )}
      >
        <TextField
          control={form.control}
          name="email"
          label="New email address"
          type="email"
          autoComplete="email"
        />
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? <Spinner /> : null}
          Change email
        </Button>
      </form>
    </div>
  );
}
