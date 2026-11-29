import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { orgPath } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/modules/identity/application/session";
import { getProfile } from "@/modules/identity/persistence/profile";
import { listMyInvitations } from "@/modules/organizations/persistence/invitations";
import { listMyOrganizations } from "@/modules/organizations/persistence/organizations";
import { LAST_ORG_COOKIE } from "@/modules/shell/domain/shell";

/** Post-sign-in entry point: picks the organization to open or starts onboarding. */
export default async function AppEntryPage() {
  const user = await requireUser("/app");
  const supabase = await createClient();
  const organizations = await listMyOrganizations(supabase);

  if (organizations.length > 0) {
    const remembered = (await cookies()).get(LAST_ORG_COOKIE)?.value;
    const target =
      organizations.find((org) => org.slug === remembered && org.status === "active") ??
      organizations.find((org) => org.status === "active") ??
      organizations[0];
    if (target) redirect(orgPath(target.slug));
  }

  const invitations = await listMyInvitations(supabase);
  if (invitations.length > 0) redirect("/invitations");

  const profile = await getProfile(supabase, user.id);
  redirect(profile?.onboarding_completed_at ? "/organizations/new" : "/onboarding");
}
