"use client";

import { useState } from "react";

import { useAction } from "@/components/forms/use-action";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Spinner } from "@/components/ui/spinner";
import { redeemRecoveryCodeAction, verifyMfaAction } from "@/modules/identity/application/auth-actions";

export function TotpCodeInput({
  id,
  value,
  onChange,
  invalid,
  onComplete,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  onComplete?: (value: string) => void;
}) {
  return (
    <InputOTP
      id={id}
      maxLength={6}
      inputMode="numeric"
      pattern="^[0-9]*$"
      autoComplete="one-time-code"
      value={value}
      onChange={onChange}
      onComplete={onComplete}
      aria-invalid={invalid}
      autoFocus
    >
      <InputOTPGroup>
        {Array.from({ length: 6 }, (_, index) => (
          <InputOTPSlot key={index} index={index} />
        ))}
      </InputOTPGroup>
    </InputOTP>
  );
}

export function MfaChallenge({ next }: { next?: string }) {
  const [mode, setMode] = useState<"totp" | "recovery">("totp");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { pending, run } = useAction();

  const submit = (value: string) => {
    setError(null);
    const action =
      mode === "totp" ? () => verifyMfaAction(value, next) : () => redeemRecoveryCodeAction(value);
    run(action, {
      inlineErrors: true,
      onError: (failure) => {
        setError(failure.fieldErrors?.code?.[0] ?? failure.message);
        setCode("");
      },
    });
  };

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit(code);
      }}
    >
      {mode === "totp" ? (
        <Field data-invalid={Boolean(error)}>
          <FieldLabel htmlFor="mfa-code">Authentication code</FieldLabel>
          <TotpCodeInput
            id="mfa-code"
            value={code}
            onChange={setCode}
            invalid={Boolean(error)}
            onComplete={submit}
          />
          <FieldDescription>Enter the 6-digit code from your authenticator app.</FieldDescription>
          {error ? <FieldError>{error}</FieldError> : null}
        </Field>
      ) : (
        <Field data-invalid={Boolean(error)}>
          <FieldLabel htmlFor="recovery-code">Recovery code</FieldLabel>
          <Input
            id="recovery-code"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="ABCDE-23456"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-invalid={Boolean(error)}
            autoFocus
          />
          <FieldDescription>
            Using a recovery code removes your current authenticator. You will be asked to set up a new one.
          </FieldDescription>
          {error ? <FieldError>{error}</FieldError> : null}
        </Field>
      )}
      <Button type="submit" className="w-full" disabled={pending || code.length === 0}>
        {pending ? <Spinner /> : null}
        Verify
      </Button>
      <Button
        type="button"
        variant="link"
        className="w-full"
        onClick={() => {
          setMode(mode === "totp" ? "recovery" : "totp");
          setCode("");
          setError(null);
        }}
      >
        {mode === "totp" ? "Use a recovery code instead" : "Use your authenticator app"}
      </Button>
    </form>
  );
}
