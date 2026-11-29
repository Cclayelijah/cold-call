"use client";

import type { ReactNode } from "react";
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";

import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

interface TextFieldProps<F extends FieldValues> {
  control: Control<F>;
  name: FieldPath<F>;
  label: string;
  description?: ReactNode;
  type?: "text" | "email" | "password" | "url";
  autoComplete?: string;
  placeholder?: string;
  multiline?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
}

/** A labeled input bound to React Hook Form with accessible error messaging. */
export function TextField<F extends FieldValues>({
  control,
  name,
  label,
  description,
  type = "text",
  autoComplete,
  placeholder,
  multiline,
  disabled,
  autoFocus,
}: TextFieldProps<F>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const id = `field-${name}`;
        const describedBy = fieldState.error ? `${id}-error` : description ? `${id}-description` : undefined;
        const common = {
          ...field,
          value: field.value ?? "",
          id,
          disabled,
          autoFocus,
          placeholder,
          "aria-invalid": fieldState.invalid,
          "aria-describedby": describedBy,
        };
        return (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            {multiline ? (
              <Textarea {...common} rows={3} />
            ) : (
              <Input {...common} type={type} autoComplete={autoComplete} />
            )}
            {description && !fieldState.error ? (
              <FieldDescription id={`${id}-description`}>{description}</FieldDescription>
            ) : null}
            <FieldError id={`${id}-error`} errors={[fieldState.error]} />
          </Field>
        );
      }}
    />
  );
}
