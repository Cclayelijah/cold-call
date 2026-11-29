"use client";

import { useTheme } from "next-themes";
import { useState } from "react";

import { useAction } from "@/components/forms/use-action";
import { useHydrated } from "@/hooks/use-hydrated";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { updateNotificationPreferencesAction } from "@/modules/identity/application/account-actions";
import type { NotificationPreferences } from "@/modules/identity/domain/schemas";

const IN_APP_TOPICS = [
  { key: "invitations", label: "Invitations", description: "When someone invites you to an organization." },
  {
    key: "membership",
    label: "Team activity",
    description: "When people join from your invitations or your roles change.",
  },
] as const;

export function NotificationPreferencesForm({ initial }: { initial: NotificationPreferences }) {
  const [preferences, setPreferences] = useState(initial);
  const { pending, run } = useAction();

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => updateNotificationPreferencesAction(preferences), { success: "Preferences saved." });
      }}
    >
      <FieldSet>
        <FieldLegend variant="label">In-app notifications</FieldLegend>
        <FieldGroup>
          {IN_APP_TOPICS.map((topic) => (
            <Field key={topic.key} orientation="horizontal">
              <FieldContent>
                <FieldLabel htmlFor={`pref-${topic.key}`}>{topic.label}</FieldLabel>
                <FieldDescription>{topic.description}</FieldDescription>
              </FieldContent>
              <Switch
                id={`pref-${topic.key}`}
                checked={preferences.in_app[topic.key]}
                onCheckedChange={(checked) =>
                  setPreferences((current) => ({
                    ...current,
                    in_app: { ...current.in_app, [topic.key]: checked },
                  }))
                }
              />
            </Field>
          ))}
          <Field orientation="horizontal" data-disabled>
            <FieldContent>
              <FieldLabel htmlFor="pref-security">Security and access</FieldLabel>
              <FieldDescription>
                Ownership changes, suspensions and sign-in alerts are always delivered.
              </FieldDescription>
            </FieldContent>
            <Switch id="pref-security" checked disabled />
          </Field>
        </FieldGroup>
      </FieldSet>
      <Button type="submit" disabled={pending}>
        {pending ? <Spinner /> : null}
        Save preferences
      </Button>
    </form>
  );
}

const THEMES = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
] as const;

export function ThemePreference() {
  const { theme, setTheme } = useTheme();
  const mounted = useHydrated();

  return (
    <RadioGroup
      value={mounted ? (theme ?? "system") : undefined}
      onValueChange={setTheme}
      className="grid gap-2 sm:grid-cols-3"
      aria-label="Theme"
    >
      {THEMES.map((option) => (
        <Field key={option.value} orientation="horizontal" className="rounded-md border p-3">
          <RadioGroupItem value={option.value} id={`theme-${option.value}`} />
          <FieldLabel htmlFor={`theme-${option.value}`} className="font-normal">
            {option.label}
          </FieldLabel>
        </Field>
      ))}
    </RadioGroup>
  );
}
