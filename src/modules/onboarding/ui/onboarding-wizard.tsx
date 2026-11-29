"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { TextField } from "@/components/forms/form-field";
import { TimeZoneField } from "@/components/forms/time-zone-field";
import { useAction } from "@/components/forms/use-action";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { orgPath } from "@/lib/routes";
import { cn } from "@/lib/utils";
import {
  completeOnboardingAction,
  updateProfileAction,
} from "@/modules/identity/application/account-actions";
import { profileSchema } from "@/modules/identity/domain/schemas";
import { CreateOrganizationForm } from "@/modules/organizations/ui/create-organization-form";
import { InviteMemberForm } from "@/modules/organizations/ui/invite-member-form";
import { ProjectForm } from "@/modules/projects/ui/project-form";

const STEPS = [
  { id: "profile", label: "Your profile" },
  { id: "organization", label: "Organization" },
  { id: "project", label: "First project" },
  { id: "invite", label: "Invite your team" },
] as const;

type StepId = (typeof STEPS)[number]["id"];

interface OnboardingWizardProps {
  profile: { displayName: string; timeZone: string; locale: string };
  existingOrgSlug: string | null;
}

export function OnboardingWizard({ profile, existingOrgSlug }: OnboardingWizardProps) {
  const router = useRouter();
  const [step, setStep] = useState<StepId>("profile");
  const [orgSlug, setOrgSlug] = useState<string | null>(existingOrgSlug);
  const finish = useAction();
  const profileAction = useAction();
  const profileForm = useForm<z.input<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: profile,
  });

  const complete = () =>
    finish.run(() => completeOnboardingAction(), {
      onSuccess: () => router.push(orgSlug ? orgPath(orgSlug) : "/app"),
    });

  const stepIndex = STEPS.findIndex((candidate) => candidate.id === step);

  return (
    <div className="space-y-6">
      <ol className="grid grid-cols-4 gap-2" aria-label="Setup progress">
        {STEPS.map((candidate, index) => (
          <li
            key={candidate.id}
            aria-current={candidate.id === step ? "step" : undefined}
            className="space-y-1"
          >
            <div className={cn("bg-muted h-1.5 rounded-full", index <= stepIndex && "bg-primary")} />
            <p
              className={cn(
                "text-muted-foreground text-xs",
                candidate.id === step && "text-foreground font-medium",
              )}
            >
              {candidate.label}
            </p>
          </li>
        ))}
      </ol>

      {step === "profile" ? (
        <Card>
          <CardHeader>
            <CardTitle>Welcome to Cold Call Complex</CardTitle>
            <CardDescription>Confirm how teammates will see you.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              noValidate
              className="space-y-4"
              onSubmit={profileForm.handleSubmit((values) =>
                profileAction.run(() => updateProfileAction(values), {
                  form: profileForm,
                  onSuccess: () => setStep(orgSlug ? "project" : "organization"),
                }),
              )}
            >
              <FieldGroup>
                <TextField
                  control={profileForm.control}
                  name="displayName"
                  label="Full name"
                  autoComplete="name"
                  autoFocus
                />
                <TimeZoneField control={profileForm.control} name="timeZone" />
              </FieldGroup>
              <Button type="submit" disabled={profileAction.pending}>
                {profileAction.pending ? <Spinner /> : null}
                Continue
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {step === "organization" ? (
        <Card>
          <CardHeader>
            <CardTitle>Create your organization</CardTitle>
            <CardDescription>
              Your organization holds your team, projects and settings. You will be its owner.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CreateOrganizationForm
              submitLabel="Create and continue"
              onCreated={(slug) => {
                setOrgSlug(slug);
                setStep("project");
              }}
            />
          </CardContent>
        </Card>
      ) : null}

      {step === "project" && orgSlug ? (
        <Card>
          <CardHeader>
            <CardTitle>Create your first project</CardTitle>
            <CardDescription>
              Projects group a campaign, territory or client engagement. You can add more later.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ProjectForm
              orgSlug={orgSlug}
              submitLabel="Create and continue"
              onSaved={() => setStep("invite")}
              secondaryAction={
                <Button type="button" variant="ghost" onClick={() => setStep("invite")}>
                  Skip for now
                </Button>
              }
            />
          </CardContent>
        </Card>
      ) : null}

      {step === "invite" && orgSlug ? (
        <Card>
          <CardHeader>
            <CardTitle>Invite your team</CardTitle>
            <CardDescription>
              Invitees join with the Member role. You can change roles in Settings, Members.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <InviteMemberForm orgSlug={orgSlug} />
            <div className="flex items-center gap-2 border-t pt-4">
              <Button type="button" onClick={complete} disabled={finish.pending}>
                {finish.pending ? <Spinner /> : <CheckCircle2 />}
                Finish setup
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
