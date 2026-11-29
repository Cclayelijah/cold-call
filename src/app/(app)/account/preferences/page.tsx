import type { Metadata } from "next";

import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/modules/identity/application/session";
import { notificationPreferencesSchema } from "@/modules/identity/domain/schemas";
import { getProfile } from "@/modules/identity/persistence/profile";
import { NotificationPreferencesForm, ThemePreference } from "@/modules/identity/ui/preferences-form";

export const metadata: Metadata = { title: "Preferences" };

const DEFAULT_PREFERENCES = {
  email: { invitations: true, membership: true, security: true },
  in_app: { invitations: true, membership: true, security: true },
} as const;

export default async function AccountPreferencesPage() {
  const user = await requireUser("/account/preferences");
  const profile = await getProfile(await createClient(), user.id);
  const parsed = notificationPreferencesSchema.safeParse(profile?.notification_preferences);
  const preferences = parsed.success ? parsed.data : DEFAULT_PREFERENCES;

  return (
    <>
      <PageHeader title="Preferences" description="Notifications and appearance." />
      <Card>
        <CardHeader>
          <CardTitle>Notifications</CardTitle>
          <CardDescription>Choose which events appear in your notification inbox.</CardDescription>
        </CardHeader>
        <CardContent>
          <NotificationPreferencesForm initial={preferences} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>Stored on this device.</CardDescription>
        </CardHeader>
        <CardContent>
          <ThemePreference />
        </CardContent>
      </Card>
    </>
  );
}
