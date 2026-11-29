import { z } from "zod";

import { organizationSlugSchema } from "@/lib/slug";
import { emailSchema } from "@/modules/identity/domain/schemas";

export const organizationNameSchema = z
  .string()
  .trim()
  .min(1, "Enter a name.")
  .max(100, "Use at most 100 characters.");

export const createOrganizationSchema = z.object({
  name: organizationNameSchema,
  slug: organizationSlugSchema,
});

export const organizationSettingsSchema = z.object({
  name: organizationNameSchema,
  requireMfaForPrivileged: z.boolean(),
});

export const inviteMemberSchema = z.object({
  email: emailSchema,
  roleIds: z.array(z.uuid()).max(20),
});

export const memberStatusSchema = z.enum(["active", "suspended"]);
export const organizationStatusSchema = z.enum(["active", "archived"]);
