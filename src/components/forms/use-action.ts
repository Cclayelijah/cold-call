"use client";

import { useCallback, useTransition } from "react";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { toast } from "sonner";

import type { ActionResult } from "@/lib/errors";

type ActionError = Extract<ActionResult<unknown>, { ok: false }>["error"];

interface RunOptions<T, F extends FieldValues> {
  success?: string | ((data: T) => string);
  onSuccess?: (data: T) => void;
  onError?: (error: ActionError) => void;
  /** Maps server `fieldErrors` onto this form; remaining errors are shown as a toast. */
  form?: UseFormReturn<F>;
  /** Set when the caller renders non-field errors inline instead. */
  inlineErrors?: boolean;
}

/** Runs a server action in a transition and reports the ActionResult through toasts or form errors. */
export function useAction() {
  const [pending, startTransition] = useTransition();

  const run = useCallback(
    <T, F extends FieldValues = FieldValues>(
      action: () => Promise<ActionResult<T>>,
      options: RunOptions<T, F> = {},
    ) => {
      startTransition(async () => {
        let result: ActionResult<T>;
        try {
          result = await action();
        } catch {
          toast.error("The request could not be completed. Check your connection and try again.");
          return;
        }
        if (result.ok) {
          const message =
            typeof options.success === "function" ? options.success(result.data) : options.success;
          if (message) toast.success(message);
          options.onSuccess?.(result.data);
          return;
        }
        const { error } = result;
        let shownOnForm = false;
        if (options.form && error.fieldErrors) {
          for (const [field, messages] of Object.entries(error.fieldErrors)) {
            if (field === "_form" || !messages[0]) continue;
            options.form.setError(field as Path<F>, { type: "server", message: messages[0] });
            shownOnForm = true;
          }
        }
        if (!shownOnForm && !options.inlineErrors) toast.error(error.message);
        options.onError?.(error);
      });
    },
    [],
  );

  return { pending, run };
}
