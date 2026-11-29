import { z } from "zod";

import { isPermissionKey } from "./permissions";

export const roleSchema = z.object({
  name: z.string().trim().min(1, "Enter a role name.").max(60, "Use at most 60 characters."),
  description: z.string().trim().max(300, "Use at most 300 characters."),
  permissions: z.array(z.string().refine(isPermissionKey, "Unknown permission.")).max(100),
});
