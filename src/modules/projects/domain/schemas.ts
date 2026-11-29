import { z } from "zod";

import { slugSchema } from "@/lib/slug";

export const projectSchema = z.object({
  name: z.string().trim().min(1, "Enter a project name.").max(100, "Use at most 100 characters."),
  slug: slugSchema,
  description: z.string().trim().max(1000, "Use at most 1000 characters."),
  timeZone: z.string().trim().min(1, "Choose a time zone.").max(64),
});

export const projectGatesSchema = z.object({
  mode: z.enum(["any", "all"]),
  roleIds: z.array(z.uuid()).max(50),
});

export const projectStatusSchema = z.enum(["active", "archived"]);
