"use client";

import { useEffect } from "react";
import type { UseFormReturn } from "react-hook-form";

import { slugify } from "@/lib/slug";

type NameAndSlug = { name: string; slug: string };

/** Fills `slug` from `name` until the user edits the slug themselves. */
export function useSlugFromName<F extends NameAndSlug>(form: UseFormReturn<F>, enabled = true): void {
  useEffect(() => {
    if (!enabled) return;
    const typed = form as unknown as UseFormReturn<NameAndSlug>;
    const subscription = typed.watch((values, { name }) => {
      if (name === "name" && !typed.getFieldState("slug").isDirty) {
        typed.setValue("slug", slugify(values.name ?? ""), { shouldValidate: typed.formState.isSubmitted });
      }
    });
    return () => subscription.unsubscribe();
  }, [form, enabled]);
}
