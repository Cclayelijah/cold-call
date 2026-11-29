import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/modules/identity/application/session";
import { hasAcceptedCurrentLegal } from "@/modules/identity/domain/legal";
import { listLegalAcceptances } from "@/modules/identity/persistence/profile";

/** Every signed-in page requires acceptance of the current Terms of Service and Privacy Policy. */
export default async function SignedInLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const acceptances = await listLegalAcceptances(await createClient(), user.id);
  if (!hasAcceptedCurrentLegal(acceptances)) redirect("/accept-terms");
  return children;
}
