import "server-only";

import * as Sentry from "@sentry/nextjs";
import { unstable_rethrow } from "next/navigation";
import type { z } from "zod";

import {
  type ActionResult,
  AppError,
  type AppErrorCode,
  fail,
  ok,
  toAppError,
  validationError,
} from "@/lib/errors";
import { getRequestLogger } from "@/lib/request-context";

/**
 * Runs a server action body and converts failures into an ActionResult. Next.js control-flow errors
 * (redirect, notFound) are rethrown; unexpected errors are logged with the request id.
 */
export async function runAction<T>(name: string, body: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return ok(await body());
  } catch (error) {
    unstable_rethrow(error);
    const appError = toAppError(error);
    if (appError.code === "INTERNAL") {
      const log = await getRequestLogger();
      log.error("action failed", { action: name, error });
      Sentry.captureException(error, { tags: { action: name } });
    }
    return fail(appError);
  }
}

/** Parses untrusted action input, throwing a VALIDATION AppError with field errors on failure. */
export function parseInput<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw validationError(parsed.error);
  return parsed.data;
}

/** Throws the database error (mapped by toAppError) when a Supabase call failed. */
export function unwrap<T>(result: { data: T; error: unknown }): T {
  if (result.error) throw toAppError(result.error);
  return result.data;
}

/** Like unwrap, but reports the listed error codes against a form field (e.g. a taken slug). */
export function unwrapForField<T>(
  result: { data: T; error: unknown },
  field: string,
  codes: readonly AppErrorCode[] = ["CONFLICT"],
): T {
  if (!result.error) return result.data;
  const error = toAppError(result.error);
  if (!codes.includes(error.code)) throw error;
  throw new AppError(error.code, error.message, { fieldErrors: { [field]: [error.message] }, cause: error });
}

export function assertFound<T>(value: T | null | undefined, message = "Not found."): T {
  if (value === null || value === undefined) throw new AppError("NOT_FOUND", message);
  return value;
}
