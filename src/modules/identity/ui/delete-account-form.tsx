"use client";

import { useState } from "react";

import { useAction } from "@/components/forms/use-action";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { deleteAccountAction } from "@/modules/identity/application/account-actions";

export function DeleteAccountForm({ email, requirePassword }: { email: string; requirePassword: boolean }) {
  const [confirmation, setConfirmation] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const { pending, run } = useAction();
  const matches = confirmation.trim().toLowerCase() === email.toLowerCase();

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        setErrors({});
        run(() => deleteAccountAction({ confirmation, password: requirePassword ? password : undefined }), {
          onError: (error) => setErrors(error.fieldErrors ?? {}),
        });
      }}
    >
      <FieldGroup>
        <Field data-invalid={Boolean(errors.confirmation)}>
          <FieldLabel htmlFor="delete-confirmation">
            Type <span className="font-mono">{email}</span> to confirm
          </FieldLabel>
          <Input
            id="delete-confirmation"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            autoComplete="off"
            aria-invalid={Boolean(errors.confirmation)}
          />
          <FieldError>{errors.confirmation?.[0]}</FieldError>
        </Field>
        {requirePassword ? (
          <Field data-invalid={Boolean(errors.password)}>
            <FieldLabel htmlFor="delete-password">Password</FieldLabel>
            <Input
              id="delete-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              aria-invalid={Boolean(errors.password)}
            />
            <FieldError>{errors.password?.[0]}</FieldError>
          </Field>
        ) : null}
      </FieldGroup>
      <Button
        type="submit"
        variant="destructive"
        disabled={!matches || pending || (requirePassword && !password)}
      >
        {pending ? <Spinner /> : null}
        Permanently delete my account
      </Button>
    </form>
  );
}
