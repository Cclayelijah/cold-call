"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import type { z } from "zod";

import { TextField } from "@/components/forms/form-field";
import { useAction } from "@/components/forms/use-action";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { IssuedInvitation } from "@/modules/organizations/application/invitation-actions";
import { inviteMemberAction } from "@/modules/organizations/application/invitation-actions";
import { inviteMemberSchema } from "@/modules/organizations/domain/schemas";

type Values = z.input<typeof inviteMemberSchema>;

export interface InvitableRole {
  id: string;
  name: string;
  description: string | null;
  /** False when the inviter lacks a permission this role grants. */
  grantable: boolean;
}

export function InviteLinkNotice({ issued, email }: { issued: IssuedInvitation; email: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Alert role="status">
      <AlertTitle>
        {issued.emailDelivered
          ? `Invitation emailed to ${email}`
          : issued.emailError
            ? `Invitation created, but the email to ${email} failed`
            : `Invitation created for ${email} (email delivery is disabled in this environment)`}
      </AlertTitle>
      <AlertDescription className="space-y-2">
        <p>
          This link is shown only once. Share it directly with the invitee if needed. It expires in 7 days.
        </p>
        <div className="flex gap-2">
          <Input
            readOnly
            value={issued.inviteUrl}
            aria-label="Invitation link"
            onFocus={(event) => event.currentTarget.select()}
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Copy invitation link"
            onClick={async () => {
              await navigator.clipboard.writeText(issued.inviteUrl);
              setCopied(true);
            }}
          >
            {copied ? <Check /> : <Copy />}
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}

interface InviteMemberFormProps {
  orgSlug: string;
  /** When omitted the invitee receives the default Member role. */
  roles?: InvitableRole[];
  defaultRoleIds?: string[];
}

export function InviteMemberForm({ orgSlug, roles, defaultRoleIds = [] }: InviteMemberFormProps) {
  const { pending, run } = useAction();
  const [issued, setIssued] = useState<{ result: IssuedInvitation; email: string } | null>(null);
  const form = useForm<Values>({
    resolver: zodResolver(inviteMemberSchema),
    defaultValues: { email: "", roleIds: defaultRoleIds },
  });

  return (
    <div className="space-y-4">
      {issued ? <InviteLinkNotice issued={issued.result} email={issued.email} /> : null}
      <form
        noValidate
        className="space-y-4"
        onSubmit={form.handleSubmit((values) =>
          run(() => inviteMemberAction(orgSlug, values), {
            form,
            onSuccess: (result) => {
              setIssued({ result, email: values.email });
              form.reset({ email: "", roleIds: defaultRoleIds });
            },
          }),
        )}
      >
        <FieldGroup>
          <TextField
            control={form.control}
            name="email"
            label="Email address"
            type="email"
            autoComplete="off"
          />
          {roles && roles.length > 0 ? (
            <Controller
              control={form.control}
              name="roleIds"
              render={({ field }) => (
                <FieldSet>
                  <FieldLegend variant="label">Roles</FieldLegend>
                  <FieldDescription>Leave empty to assign the Member role.</FieldDescription>
                  <div className="grid gap-2">
                    {roles.map((role) => {
                      const checked = field.value.includes(role.id);
                      return (
                        <Field key={role.id} orientation="horizontal" data-disabled={!role.grantable}>
                          <Checkbox
                            id={`invite-role-${role.id}`}
                            checked={checked}
                            disabled={!role.grantable}
                            onCheckedChange={(next) =>
                              field.onChange(
                                next === true
                                  ? [...field.value, role.id]
                                  : field.value.filter((id) => id !== role.id),
                              )
                            }
                          />
                          <FieldLabel htmlFor={`invite-role-${role.id}`} className="font-normal">
                            {role.name}
                            {!role.grantable ? (
                              <span className="text-muted-foreground text-xs">
                                {" "}
                                (includes permissions you do not have)
                              </span>
                            ) : null}
                          </FieldLabel>
                        </Field>
                      );
                    })}
                  </div>
                </FieldSet>
              )}
            />
          ) : null}
        </FieldGroup>
        <Button type="submit" disabled={pending}>
          {pending ? <Spinner /> : null}
          Send invitation
        </Button>
      </form>
    </div>
  );
}
