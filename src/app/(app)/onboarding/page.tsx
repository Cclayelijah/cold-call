import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { BrandMark } from "@/components/brand";
import { APP_HOME } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/modules/identity/application/session";
import { getProfile } from "@/modules/identity/persistence/profile";
import { OnboardingWizard } from "@/modules/onboarding/ui/onboarding-wizard";
import { listMyOrganizations } from "@/modules/organizations/persistence/organizations";

export const metadata: Metadata = { title: "Get started" };

export default async function OnboardingPage() {
  const user = await requireUser("/onboarding");
  const supabase = await createClient();
  const [profile, organizations] = await Promise.all([
    getProfile(supabase, user.id),
    listMyOrganizations(supabase),
  ]);
  if (profile?.onboarding_completed_at) redirect(APP_HOME);

  return (
    <div className="bg-muted/40 min-h-svh">
      <div className="mx-auto max-w-2xl space-y-8 px-4 py-10">
        <BrandMark href={APP_HOME} />
        <OnboardingWizard
          profile={{
            displayName: profile?.display_name ?? "",
            timeZone: profile?.time_zone ?? "UTC",
            locale: profile?.locale ?? "en",
          }}
          existingOrgSlug={organizations.find((org) => org.status === "active")?.slug ?? null}
        />
      </div>
    </div>
  );
}
