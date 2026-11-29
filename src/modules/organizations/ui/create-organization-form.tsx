"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { TextField } from "@/components/forms/form-field";
import { useSlugFromName } from "@/components/forms/use-slug-from-name";
import { useAction } from "@/components/forms/use-action";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { createOrganizationAction } from "@/modules/organizations/application/organization-actions";
import { createOrganizationSchema } from "@/modules/organizations/domain/schemas";

type Values = z.input<typeof createOrganizationSchema>;

export function CreateOrganizationForm({
  onCreated,
  submitLabel = "Create organization",
}: {
  onCreated: (slug: string) => void;
  submitLabel?: string;
}) {
  const { pending, run } = useAction();
  const form = useForm<Values>({
    resolver: zodResolver(createOrganizationSchema),
    defaultValues: { name: "", slug: "" },
  });
  useSlugFromName(form);

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit((values) =>
        run(() => createOrganizationAction(values), {
          form,
          success: "Organization created.",
          onSuccess: (data) => onCreated(data.slug),
        }),
      )}
    >
      <FieldGroup>
        <TextField
          control={form.control}
          name="name"
          label="Organization name"
          autoComplete="organization"
          autoFocus
        />
        <TextField
          control={form.control}
          name="slug"
          label="URL"
          description="Used in links such as /o/acme-sales. Lowercase letters, numbers and hyphens."
        />
      </FieldGroup>
      <Button type="submit" disabled={pending}>
        {pending ? <Spinner /> : null}
        {submitLabel}
      </Button>
    </form>
  );
}
