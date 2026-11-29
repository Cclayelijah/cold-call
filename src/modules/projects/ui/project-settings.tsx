"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { projectPath } from "@/lib/routes";
import { gatesSatisfied, type GateMode } from "@/modules/authorization/domain/access";
import {
  deleteProjectAction,
  setProjectGatesAction,
  setProjectStatusAction,
} from "@/modules/projects/application/actions";
import { ProjectForm } from "@/modules/projects/ui/project-form";

export function ProjectDetailsForm({
  orgSlug,
  project,
  disabled,
}: {
  orgSlug: string;
  project: { id: string; name: string; slug: string; description: string | null; timeZone: string };
  disabled: boolean;
}) {
  const router = useRouter();
  return (
    <ProjectForm
      orgSlug={orgSlug}
      project={project}
      disabled={disabled}
      onSaved={(slug) => {
        if (slug !== project.slug) router.replace(projectPath(orgSlug, slug, "settings"));
        else router.refresh();
      }}
    />
  );
}

export interface GateRoleOption {
  id: string;
  name: string;
}

export interface AccessPreviewMember {
  memberId: string;
  name: string;
  roleIds: string[];
  hasViewPermission: boolean;
  bypass: boolean;
}

interface GatesEditorProps {
  orgSlug: string;
  projectId: string;
  roles: GateRoleOption[];
  initialMode: GateMode;
  initialRoleIds: string[];
  members: AccessPreviewMember[];
}

/** Edits role gates with a live preview computed with the same rule the database applies. */
export function GatesEditor({
  orgSlug,
  projectId,
  roles,
  initialMode,
  initialRoleIds,
  members,
}: GatesEditorProps) {
  const router = useRouter();
  const [mode, setMode] = useState<GateMode>(initialMode);
  const [roleIds, setRoleIds] = useState<string[]>(initialRoleIds);
  const { pending, run } = useAction();

  const preview = members.map((member) => {
    const canView =
      member.hasViewPermission && (member.bypass || gatesSatisfied(mode, roleIds, member.roleIds));
    const reason = !member.hasViewPermission
      ? "No View projects permission"
      : member.bypass
        ? "Owner or administrator"
        : roleIds.length === 0
          ? "Project is not gated"
          : canView
            ? "Holds the required roles"
            : "Missing a required role";
    return { ...member, canView, reason };
  });
  const visibleCount = preview.filter((member) => member.canView).length;
  const dirty =
    mode !== initialMode ||
    roleIds.length !== initialRoleIds.length ||
    roleIds.some((id) => !initialRoleIds.includes(id));

  return (
    <div className="space-y-6">
      <FieldSet>
        <FieldLegend variant="label">Required roles</FieldLegend>
        <FieldDescription>
          Leave empty so every member with View projects can access the project.
        </FieldDescription>
        <div className="grid gap-2 sm:grid-cols-2">
          {roles.map((role) => (
            <Field key={role.id} orientation="horizontal">
              <Checkbox
                id={`gate-${role.id}`}
                checked={roleIds.includes(role.id)}
                onCheckedChange={(checked) =>
                  setRoleIds((current) =>
                    checked === true ? [...current, role.id] : current.filter((id) => id !== role.id),
                  )
                }
              />
              <FieldLabel htmlFor={`gate-${role.id}`} className="font-normal">
                {role.name}
              </FieldLabel>
            </Field>
          ))}
        </div>
      </FieldSet>
      <FieldSet>
        <FieldLegend variant="label">Match</FieldLegend>
        <RadioGroup
          value={mode}
          onValueChange={(value) => setMode(value as GateMode)}
          className="grid gap-2 sm:grid-cols-2"
        >
          <Field orientation="horizontal" className="rounded-md border p-3">
            <RadioGroupItem value="any" id="gate-mode-any" />
            <FieldLabel htmlFor="gate-mode-any" className="font-normal">
              ANY: at least one selected role
            </FieldLabel>
          </Field>
          <Field orientation="horizontal" className="rounded-md border p-3">
            <RadioGroupItem value="all" id="gate-mode-all" />
            <FieldLabel htmlFor="gate-mode-all" className="font-normal">
              ALL: every selected role
            </FieldLabel>
          </Field>
        </RadioGroup>
      </FieldSet>

      <div className="space-y-2">
        <p className="text-sm font-medium">
          Access preview: {visibleCount} of {preview.length} active members
        </p>
        <ul className="max-h-72 divide-y overflow-y-auto rounded-md border text-sm">
          {preview.map((member) => (
            <li key={member.memberId} className="flex items-center justify-between gap-3 px-3 py-2">
              <span className="truncate">{member.name}</span>
              <span className="flex shrink-0 items-center gap-2">
                <span className="text-muted-foreground text-xs">{member.reason}</span>
                <Badge variant={member.canView ? "secondary" : "outline"}>
                  {member.canView ? "Can view" : "No access"}
                </Badge>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <Button
        type="button"
        disabled={!dirty || pending}
        onClick={() =>
          run(() => setProjectGatesAction(orgSlug, projectId, { mode, roleIds }), {
            success: "Access rules saved.",
            onSuccess: () => router.refresh(),
          })
        }
      >
        {pending ? <Spinner /> : null}
        Save access rules
      </Button>
    </div>
  );
}

export function ProjectDangerZone({
  orgSlug,
  project,
}: {
  orgSlug: string;
  project: { id: string; name: string; slug: string; status: "active" | "archived" };
}) {
  const router = useRouter();
  const status = useAction();
  const remove = useAction();
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const archived = project.status === "archived";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">{archived ? "Restore project" : "Archive project"}</p>
          <p className="text-muted-foreground text-sm">
            {archived
              ? "Make the project active again."
              : "Archived projects are read-only and hidden from the default list."}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={status.pending}
          onClick={() =>
            status.run(() => setProjectStatusAction(orgSlug, project.id, archived ? "active" : "archived"), {
              success: archived ? "Project restored." : "Project archived.",
              onSuccess: () => router.refresh(),
            })
          }
        >
          {status.pending ? <Spinner /> : null}
          {archived ? "Restore" : "Archive"}
        </Button>
      </div>
      {archived ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <div>
            <p className="text-sm font-medium">Delete project</p>
            <p className="text-muted-foreground text-sm">
              Permanently deletes the project and its settings. This cannot be undone.
            </p>
          </div>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button type="button" variant="destructive">
                Delete
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete {project.name}?</AlertDialogTitle>
                <AlertDialogDescription>
                  This permanently deletes the project. Type its URL to confirm.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <Field data-invalid={Boolean(error)}>
                <FieldLabel htmlFor="delete-project-confirmation">
                  Type <span className="font-mono">{project.slug}</span>
                </FieldLabel>
                <Input
                  id="delete-project-confirmation"
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                  autoComplete="off"
                />
                <FieldError>{error}</FieldError>
              </Field>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  disabled={confirmation.trim() !== project.slug || remove.pending}
                  onClick={(event) => {
                    event.preventDefault();
                    setError(null);
                    remove.run(() => deleteProjectAction(orgSlug, project.id, project.slug, confirmation), {
                      onError: (failure) =>
                        setError(failure.fieldErrors?.confirmation?.[0] ?? failure.message),
                    });
                  }}
                >
                  {remove.pending ? <Spinner /> : null}
                  Delete project
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      ) : null}
    </div>
  );
}
