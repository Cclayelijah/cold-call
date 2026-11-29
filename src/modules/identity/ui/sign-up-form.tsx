"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import type { z } from "zod";

import { TextField } from "@/components/forms/form-field";
import { useAction } from "@/components/forms/use-action";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { signUpAction } from "@/modules/identity/application/auth-actions";
import { signUpSchema } from "@/modules/identity/domain/schemas";

type Values = z.input<typeof signUpSchema>;

export function SignUpForm() {
  const { pending, run } = useAction();
  const form = useForm<Values>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      displayName: "",
      email: "",
      password: "",
      confirmPassword: "",
      acceptLegal: false as unknown as true,
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    run(() => signUpAction({ ...values, timeZone }), { form });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <FieldGroup>
        <TextField
          control={form.control}
          name="displayName"
          label="Full name"
          autoComplete="name"
          autoFocus
        />
        <TextField control={form.control} name="email" label="Work email" type="email" autoComplete="email" />
        <TextField
          control={form.control}
          name="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          description="At least 10 characters, including a letter and a number."
        />
        <TextField
          control={form.control}
          name="confirmPassword"
          label="Confirm password"
          type="password"
          autoComplete="new-password"
        />
        <Controller
          control={form.control}
          name="acceptLegal"
          render={({ field, fieldState }) => (
            <Field orientation="horizontal" data-invalid={fieldState.invalid}>
              <Checkbox
                id="field-acceptLegal"
                checked={field.value === true}
                onCheckedChange={(checked) => field.onChange(checked === true)}
                aria-invalid={fieldState.invalid}
                aria-describedby={fieldState.error ? "field-acceptLegal-error" : undefined}
              />
              <div className="space-y-1">
                <FieldLabel htmlFor="field-acceptLegal" className="leading-snug font-normal">
                  <span>
                    I agree to the{" "}
                    <Link href="/terms" target="_blank" className="underline underline-offset-4">
                      Terms of Service
                    </Link>{" "}
                    and{" "}
                    <Link href="/privacy" target="_blank" className="underline underline-offset-4">
                      Privacy Policy
                    </Link>
                    .
                  </span>
                </FieldLabel>
                <FieldError id="field-acceptLegal-error" errors={[fieldState.error]} />
              </div>
            </Field>
          )}
        />
      </FieldGroup>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? <Spinner /> : null}
        Create account
      </Button>
    </form>
  );
}
