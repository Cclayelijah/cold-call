"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { TextField } from "@/components/forms/form-field";
import { browserTimeZone, TimeZoneField } from "@/components/forms/time-zone-field";
import { useAction } from "@/components/forms/use-action";
import { useSlugFromName } from "@/components/forms/use-slug-from-name";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { createProjectAction, updateProjectAction } from "@/modules/projects/application/actions";
import { projectSchema } from "@/modules/projects/domain/schemas";

type Values = z.input<typeof projectSchema>;

interface ProjectFormProps {
  orgSlug: string;
  /** When set, the form edits this project instead of creating one. */
  project?: { id: string; name: string; slug: string; description: string | null; timeZone: string };
  onSaved: (slug: string) => void;
  submitLabel?: string;
  disabled?: boolean;
  secondaryAction?: ReactNode;
}

export function ProjectForm({
  orgSlug,
  project,
  onSaved,
  submitLabel,
  disabled,
  secondaryAction,
}: ProjectFormProps) {
  const { pending, run } = useAction();
  const form = useForm<Values>({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      name: project?.name ?? "",
      slug: project?.slug ?? "",
      description: project?.description ?? "",
      timeZone: project?.timeZone ?? browserTimeZone(),
    },
  });
  useSlugFromName(form, !project);

  const onSubmit = form.handleSubmit((values) => {
    const action = project
      ? () => updateProjectAction(orgSlug, project.id, values)
      : () => createProjectAction(orgSlug, values);
    run(action, {
      form,
      success: project ? "Project updated." : "Project created.",
      onSuccess: (data) => onSaved(data.slug),
    });
  });

  return (
    <form noValidate className="space-y-4" onSubmit={onSubmit}>
      <FieldGroup>
        <TextField
          control={form.control}
          name="name"
          label="Project name"
          disabled={disabled}
          autoFocus={!project}
        />
        <TextField
          control={form.control}
          name="slug"
          label="URL"
          description="Unique within the organization."
          disabled={disabled}
        />
        <TextField
          control={form.control}
          name="description"
          label="Description"
          multiline
          disabled={disabled}
        />
        <TimeZoneField
          control={form.control}
          name="timeZone"
          description="Used for calling windows and schedules."
          disabled={disabled}
        />
      </FieldGroup>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={pending || disabled}>
          {pending ? <Spinner /> : null}
          {submitLabel ?? (project ? "Save changes" : "Create project")}
        </Button>
        {secondaryAction}
      </div>
    </form>
  );
}
