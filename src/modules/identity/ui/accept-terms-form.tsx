"use client";

import { useState } from "react";

import { useAction } from "@/components/forms/use-action";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { acceptLegalAction } from "@/modules/identity/application/auth-actions";

export function AcceptTermsForm() {
  const [agreed, setAgreed] = useState(false);
  const { pending, run } = useAction();
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => acceptLegalAction());
      }}
    >
      <Field orientation="horizontal">
        <Checkbox
          id="accept-legal"
          checked={agreed}
          onCheckedChange={(checked) => setAgreed(checked === true)}
        />
        <FieldLabel htmlFor="accept-legal" className="font-normal">
          I have read and agree to the updated Terms of Service and Privacy Policy.
        </FieldLabel>
      </Field>
      <Button type="submit" className="w-full" disabled={!agreed || pending}>
        {pending ? <Spinner /> : null}
        Continue
      </Button>
    </form>
  );
}
