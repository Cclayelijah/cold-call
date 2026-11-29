import type { Metadata } from "next";

import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/modules/identity/application/session";
import { getAvatarUrl, getProfile } from "@/modules/identity/persistence/profile";
import { AvatarEditor, ProfileForm } from "@/modules/identity/ui/profile-form";

export const metadata: Metadata = { title: "Profile" };

export default async function AccountProfilePage() {
  const user = await requireUser("/account");
  const supabase = await createClient();
  const profile = await getProfile(supabase, user.id);
  const avatarUrl = await getAvatarUrl(supabase, profile?.avatar_path ?? null);
  const displayName = profile?.display_name ?? "";

  return (
    <>
      <PageHeader title="Profile" description="How you appear to teammates across your organizations." />
      <Card>
        <CardHeader>
          <CardTitle>Photo</CardTitle>
          <CardDescription>Visible only to members of organizations you belong to.</CardDescription>
        </CardHeader>
        <CardContent>
          <AvatarEditor userId={user.id} displayName={displayName || user.email} avatarUrl={avatarUrl} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <ProfileForm
            email={user.email}
            defaults={{ displayName, timeZone: profile?.time_zone ?? "UTC", locale: profile?.locale ?? "en" }}
          />
        </CardContent>
      </Card>
    </>
  );
}
