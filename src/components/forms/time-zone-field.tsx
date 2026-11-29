"use client";

import { useMemo } from "react";
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";

import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

function supportedTimeZones(): string[] {
  const zones = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  return zones.includes("UTC") ? zones : ["UTC", ...zones];
}

export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

interface TimeZoneFieldProps<F extends FieldValues> {
  control: Control<F>;
  name: FieldPath<F>;
  label?: string;
  description?: string;
  disabled?: boolean;
}

export function TimeZoneField<F extends FieldValues>({
  control,
  name,
  label = "Time zone",
  description,
  disabled,
}: TimeZoneFieldProps<F>) {
  const zones = useMemo(() => supportedTimeZones(), []);
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const id = `field-${name}`;
        const options = zones.includes(field.value) || !field.value ? zones : [field.value, ...zones];
        return (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <Select value={field.value} onValueChange={field.onChange} disabled={disabled}>
              <SelectTrigger
                id={id}
                aria-invalid={fieldState.invalid}
                onBlur={field.onBlur}
                className="w-full"
              >
                <SelectValue placeholder="Choose a time zone" />
              </SelectTrigger>
              <SelectContent className="max-h-80">
                {options.map((zone) => (
                  <SelectItem key={zone} value={zone}>
                    {zone.replaceAll("_", " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {description && !fieldState.error ? <FieldDescription>{description}</FieldDescription> : null}
            <FieldError errors={[fieldState.error]} />
          </Field>
        );
      }}
    />
  );
}
