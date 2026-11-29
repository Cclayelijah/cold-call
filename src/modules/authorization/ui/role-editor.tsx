"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ShieldAlert } from "lucide-react";
import { useRouter } from "next/navigation";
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
import { Badge } from "@/components/ui/badge";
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
import { Spinner } from "@/components/ui/spinner";
import {
  createRoleAction,
  deleteRoleAction,
  updateRoleAction,
} from "@/modules/authorization/application/role-actions";
import {
  PERMISSION_CATEGORY_LABELS,
  permissionsByCategory,
} from "@/modules/authorization/domain/permissions";
import { roleSchema } from "@/modules/authorization/domain/schemas";

type Values = z.input<typeof roleSchema>;

interface RoleEditorProps {
  orgSlug: string;
  role?: { id: string; name: string; description: string | null; isSystem: boolean; memberCount: number };
  initialPermissions: string[];
  /** Permissions the editor holds; others cannot be granted or removed (anti-escalation). */
  actorPermissions: string[];
  readOnly: boolean;
  /** Roles without an explicit permission list, e.g. Owner and Administrator. */
  grantsAll?: boolean;
}

const GROUPS = permissionsByCategory();

export function RoleEditor({
  orgSlug,
  role,
  initialPermissions,
  actorPermissions,
  readOnly,
  grantsAll,
}: RoleEditorProps) {
  const router = useRouter();
  const save = useAction();
  const remove = useAction();
  const held = new Set(actorPermissions);
  const form = useForm<Values>({
    resolver: zodResolver(roleSchema),
    defaultValues: {
      name: role?.name ?? "",
      description: role?.description ?? "",
      permissions: initialPermissions,
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    if (role) {
      save.run(() => updateRoleAction(orgSlug, role.id, values), {
        form,
        success: "Role saved. Changes apply immediately.",
        onSuccess: () => {
          form.reset(values);
          router.refresh();
        },
      });
    } else {
      save.run(() => createRoleAction(orgSlug, values), { form, success: "Role created." });
    }
  });

  return (
    <form noValidate className="space-y-6" onSubmit={onSubmit}>
      <FieldGroup>
        <TextField
          control={form.control}
          name="name"
          label="Role name"
          disabled={readOnly || role?.isSystem}
          description={role?.isSystem ? "System roles keep their names." : undefined}
        />
        <TextField
          control={form.control}
          name="description"
          label="Description"
          multiline
          disabled={readOnly}
        />
      </FieldGroup>

      {grantsAll ? (
        <p className="bg-muted/50 text-muted-foreground rounded-md border p-3 text-sm">
          This role grants every permission, including permissions added in future releases. It cannot be
          edited.
        </p>
      ) : (
        <Controller
          control={form.control}
          name="permissions"
          render={({ field }) => {
            const selected = new Set(field.value);
            const toggle = (key: string, checked: boolean) =>
              field.onChange(checked ? [...field.value, key] : field.value.filter((value) => value !== key));
            return (
              <div className="space-y-4">
                {GROUPS.map(({ category, permissions }) => (
                  <FieldSet key={category} className="rounded-md border p-4">
                    <FieldLegend variant="label">{PERMISSION_CATEGORY_LABELS[category]}</FieldLegend>
                    <div className="grid gap-3 md:grid-cols-2">
                      {permissions.map((permission) => {
                        const locked = readOnly || !held.has(permission.key);
                        const id = `perm-${permission.key}`;
                        return (
                          <Field key={permission.key} orientation="horizontal" data-disabled={locked}>
                            <Checkbox
                              id={id}
                              checked={selected.has(permission.key)}
                              disabled={locked}
                              onCheckedChange={(checked) => toggle(permission.key, checked === true)}
                            />
                            <div className="space-y-0.5">
                              <FieldLabel htmlFor={id} className="font-normal">
                                {permission.label}
                                {permission.privileged ? (
                                  <Badge variant="outline" className="ml-1">
                                    <ShieldAlert />
                                    Privileged
                                  </Badge>
                                ) : null}
                              </FieldLabel>
                              <FieldDescription className="text-xs">
                                {permission.description}
                                {!readOnly && !held.has(permission.key)
                                  ? " You do not hold this permission."
                                  : null}
                              </FieldDescription>
                            </div>
                          </Field>
                        );
                      })}
                    </div>
                  </FieldSet>
                ))}
              </div>
            );
          }}
        />
      )}

      {!readOnly ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button type="submit" disabled={save.pending || (Boolean(role) && !form.formState.isDirty)}>
            {save.pending ? <Spinner /> : null}
            {role ? "Save role" : "Create role"}
          </Button>
          {role && !role.isSystem ? (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button type="button" variant="ghost" className="text-destructive">
                  Delete role
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete {role.name}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    {role.memberCount > 0
                      ? `${role.memberCount} member assignment(s) will be removed and those members lose this role's permissions immediately.`
                      : "No members currently hold this role."}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    onClick={() => remove.run(() => deleteRoleAction(orgSlug, role.id))}
                  >
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          ) : null}
        </div>
      ) : null}
    </form>
  );
}
