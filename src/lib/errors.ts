import type { z } from "zod";

export type AppErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "VALIDATION"
  | "LAST_OWNER"
  | "INVITATION_INVALID"
  | "MFA_REQUIRED"
  | "RATE_LIMITED"
  | "INTERNAL";

export type FieldErrors = Record<string, string[]>;

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly fieldErrors?: FieldErrors;

  constructor(code: AppErrorCode, message: string, options?: { fieldErrors?: FieldErrors; cause?: unknown }) {
    super(message, { cause: options?.cause });
    this.name = "AppError";
    this.code = code;
    this.fieldErrors = options?.fieldErrors;
  }
}

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: { code: AppErrorCode; message: string; fieldErrors?: FieldErrors } };

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function fail(error: AppError): ActionResult<never> {
  return { ok: false, error: { code: error.code, message: error.message, fieldErrors: error.fieldErrors } };
}

export function validationError(error: z.ZodError): AppError {
  const fieldErrors: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_form";
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return new AppError("VALIDATION", "Please correct the highlighted fields.", { fieldErrors });
}

const DEFAULT_MESSAGES: Record<AppErrorCode, string> = {
  UNAUTHENTICATED: "Your session has expired. Please sign in again.",
  FORBIDDEN: "You do not have permission to perform this action.",
  NOT_FOUND: "The requested resource was not found.",
  CONFLICT: "This conflicts with an existing record.",
  VALIDATION: "Please correct the highlighted fields.",
  LAST_OWNER: "An organization must always have at least one active owner.",
  INVITATION_INVALID: "This invitation is invalid, expired, or belongs to a different email address.",
  MFA_REQUIRED: "This action requires multi-factor authentication. Verify your authenticator and try again.",
  RATE_LIMITED: "Too many attempts. Please wait and try again.",
  INTERNAL: "Something went wrong. Please try again.",
};

export function defaultMessage(code: AppErrorCode): string {
  return DEFAULT_MESSAGES[code];
}

const DATABASE_CODES: Record<string, AppErrorCode> = {
  CCC_UNAUTHENTICATED: "UNAUTHENTICATED",
  CCC_FORBIDDEN: "FORBIDDEN",
  CCC_NOT_FOUND: "NOT_FOUND",
  CCC_CONFLICT: "CONFLICT",
  CCC_INVALID: "VALIDATION",
  CCC_LAST_OWNER: "LAST_OWNER",
  CCC_INVITATION_INVALID: "INVITATION_INVALID",
  CCC_MFA_REQUIRED: "MFA_REQUIRED",
};

interface DatabaseErrorLike {
  message?: string;
  code?: string;
  details?: string | null;
  hint?: string | null;
}

/**
 * Maps a PostgREST / Postgres error into an AppError. RPCs raise `CCC_*` messages with an optional
 * human-readable `hint`; unique violations map to CONFLICT and everything else to INTERNAL.
 */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  const dbError = (error ?? {}) as DatabaseErrorLike;
  const message = dbError.message ?? "";
  const mapped = DATABASE_CODES[message.trim()];
  if (mapped) {
    return new AppError(mapped, dbError.hint || DEFAULT_MESSAGES[mapped], { cause: error });
  }
  if (dbError.code === "23505") return new AppError("CONFLICT", DEFAULT_MESSAGES.CONFLICT, { cause: error });
  if (dbError.code === "42501")
    return new AppError("FORBIDDEN", DEFAULT_MESSAGES.FORBIDDEN, { cause: error });
  return new AppError("INTERNAL", DEFAULT_MESSAGES.INTERNAL, { cause: error });
}
