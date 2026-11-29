import { z } from "zod";

export const PASSWORD_MIN_LENGTH = 10;

/** Mirrors supabase/config.toml: minimum length 10 with letters and digits. */
export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
  .max(72, "Use at most 72 characters.")
  .regex(/[A-Za-z]/, "Include at least one letter.")
  .regex(/[0-9]/, "Include at least one number.");

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address.").max(254));

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, "Enter your name.")
  .max(100, "Use at most 100 characters.");

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password.").max(72),
});

export const signUpSchema = z
  .object({
    displayName: displayNameSchema,
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptLegal: z.literal(true, { error: "You must accept the Terms of Service and Privacy Policy." }),
    timeZone: z.string().max(64).optional(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({ password: passwordSchema, confirmPassword: z.string() })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  })
  .refine((value) => value.password !== value.currentPassword, {
    path: ["password"],
    message: "Choose a password different from your current one.",
  });

export const changeEmailSchema = z.object({ email: emailSchema });

export const profileSchema = z.object({
  displayName: displayNameSchema,
  timeZone: z.string().min(1).max(64),
  locale: z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/, "Choose a supported language."),
});

const channelPreferencesSchema = z.object({
  invitations: z.boolean(),
  membership: z.boolean(),
  security: z.literal(true),
});

export const notificationPreferencesSchema = z.object({
  email: channelPreferencesSchema,
  in_app: channelPreferencesSchema,
});

export type NotificationPreferences = z.infer<typeof notificationPreferencesSchema>;

export const totpCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, "Enter the 6-digit code from your authenticator app.");

export const recoveryCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z2-9]{5}-?[A-Z2-9]{5}$/, "Enter a recovery code like ABCDE-23456.");
