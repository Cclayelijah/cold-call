"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import type { z } from "zod";

import { TextField } from "@/components/forms/form-field";
import { useAction } from "@/components/forms/use-action";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import {
  leaveOrganizationAction,
  setOrganizationStatusAction,
  transferOwnershipAction,
  updateOrganizationAction,
} from "@/modules/organizations/application/organization-actions";
import { organizationSettingsSchema } from "@/modules/organizations/domain/schemas";

type Values = z.input<typeof organizationSettingsSchema>;

export function OrganizationGeneralForm({
  orgSlug,
  defaults,
  disabled,
}: {
  orgSlug: string;
  defaults: Values;
  disabled: boolean;
}) {
  const router = useRouter();
  const { pending, run } = useAction();
  const form = useForm<Values>({
    resolver: zodResolver(organizationSettingsSchema),
    defaultValues: defaults,
  });

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit((values) =>
        run(() => updateOrganizationAction(orgSlug, values), {
          form,
          success: "Organization settings saved.",
          onSuccess: () => {
            form.reset(values);
            router.refresh();
          },
        }),
      )}
    >
      <FieldGroup>
        <TextField control={form.control} name="name" label="Organization name" disabled={disabled} />
        <Field>
          <FieldLabel>URL</FieldLabel>
          <FieldDescription className="font-mono">/o/{orgSlug}</FieldDescription>
        </Field>
        <Controller
          control={form.control}
          name="requireMfaForPrivileged"
          render={({ field }) => (
            <Field orientation="horizontal">
              <FieldContent>
                <FieldLabel htmlFor="require-mfa">
                  Require two-step verification for administrative permissions
                </FieldLabel>
                <FieldDescription>
                  Members must verify an authenticator in the current session before using privileged
                  permissions such as inviting members, managing roles or viewing the audit log.
                </FieldDescription>
              </FieldContent>
              <Switch
                id="require-mfa"
                checked={field.value}
                onCheckedChange={field.onChange}
                disabled={disabled}
              />
            </Field>
          )}
        />
      </FieldGroup>
      <Button type="submit" disabled={pending || disabled || !form.formState.isDirty}>
        {pending ? <Spinner /> : null}
        Save changes
      </Button>
    </form>
  );
}

export function TransferOwnership({
  orgSlug,
  candidates,
}: {
  orgSlug: string;
  candidates: Array<{ memberId: string; name: string }>;
}) {
  const router = useRouter();
  const [memberId, setMemberId] = useState<string>("");
  const { pending, run } = useAction();
  const target = candidates.find((candidate) => candidate.memberId === memberId);

  if (candidates.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">Invite another member before transferring ownership.</p>
    );
  }

  return (
    <div className="flex flex-wrap items-end gap-2">
      <Field className="min-w-60 flex-1">
        <FieldLabel htmlFor="transfer-target">New owner</FieldLabel>
        <Select value={memberId} onValueChange={setMemberId}>
          <SelectTrigger id="transfer-target" className="w-full">
            <SelectValue placeholder="Choose a member" />
          </SelectTrigger>
          <SelectContent>
            {candidates.map((candidate) => (
              <SelectItem key={candidate.memberId} value={candidate.memberId}>
                {candidate.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button type="button" variant="outline" disabled={!target || pending}>
            Transfer ownership
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Make {target?.name} an owner?</AlertDialogTitle>
            <AlertDialogDescription>
              They receive the Owner role and you become an Administrator. Only an owner can make you an owner
              again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                run(() => transferOwnershipAction(orgSlug, memberId), {
                  success: "Ownership transferred.",
                  onSuccess: () => router.refresh(),
                })
              }
            >
              Transfer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export function OrganizationStatusControl({ orgSlug, archived }: { orgSlug: string; archived: boolean }) {
  const router = useRouter();
  const { pending, run } = useAction();
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant={archived ? "outline" : "destructive"} disabled={pending}>
          {pending ? <Spinner /> : null}
          {archived ? "Restore organization" : "Archive organization"}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {archived ? "Restore this organization?" : "Archive this organization?"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {archived
              ? "Members regain the ability to create projects, invite people and edit roles."
              : "The organization becomes read-only: no new projects, invitations or role changes. Members keep read access and you can restore it later."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant={archived ? "default" : "destructive"}
            onClick={() =>
              run(() => setOrganizationStatusAction(orgSlug, archived ? "active" : "archived"), {
                success: archived ? "Organization restored." : "Organization archived.",
                onSuccess: () => router.refresh(),
              })
            }
          >
            {archived ? "Restore" : "Archive"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function LeaveOrganization({
  orgSlug,
  organizationName,
}: {
  orgSlug: string;
  organizationName: string;
}) {
  const { pending, run } = useAction();
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="outline" disabled={pending}>
          Leave organization
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Leave {organizationName}?</AlertDialogTitle>
          <AlertDialogDescription>
            You lose access immediately. You will need a new invitation to rejoin.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => run(() => leaveOrganizationAction(orgSlug))}
          >
            Leave
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
