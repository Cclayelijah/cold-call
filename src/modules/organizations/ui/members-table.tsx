"use client";

import { MoreHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { DataTable, type DataTableColumn } from "@/components/data-table/data-table";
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
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { formatDate } from "@/lib/format";
import {
  removeMemberAction,
  setMemberRolesAction,
  setMemberStatusAction,
} from "@/modules/organizations/application/member-actions";
import { initials } from "@/modules/shell/domain/shell";

export interface MemberListItem {
  id: string;
  name: string;
  email: string | null;
  avatarUrl: string | null;
  status: "active" | "suspended" | "removed";
  joinedAt: string;
  roleIds: string[];
  isSelf: boolean;
  isOwner: boolean;
  /** Mirrors private.assert_can_manage_member so unavailable actions are not offered. */
  manageable: boolean;
}

export interface RoleOption {
  id: string;
  name: string;
  grantable: boolean;
}

interface MembersTableProps {
  orgSlug: string;
  members: MemberListItem[];
  roles: RoleOption[];
  canManageRoles: boolean;
  canRemove: boolean;
  highlightId?: string;
  timeZone: string;
}

type PendingAction = { kind: "roles" | "suspend" | "reactivate" | "remove"; member: MemberListItem } | null;

export function MembersTable({
  orgSlug,
  members,
  roles,
  canManageRoles,
  canRemove,
  highlightId,
  timeZone,
}: MembersTableProps) {
  const router = useRouter();
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const action = useAction();
  const roleNames = new Map(roles.map((role) => [role.id, role.name]));

  const close = () => setPendingAction(null);
  const done = (message: string) => ({
    success: message,
    onSuccess: () => {
      close();
      router.refresh();
    },
  });

  const columns: DataTableColumn<MemberListItem>[] = [
    {
      id: "member",
      header: "Member",
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <Avatar className="size-8">
            {row.original.avatarUrl ? <AvatarImage src={row.original.avatarUrl} alt="" /> : null}
            <AvatarFallback className="text-xs">{initials(row.original.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate font-medium">
              {row.original.name}
              {row.original.isSelf ? <span className="text-muted-foreground font-normal"> (you)</span> : null}
            </p>
            {row.original.email ? (
              <p className="text-muted-foreground truncate text-xs">{row.original.email}</p>
            ) : null}
          </div>
        </div>
      ),
    },
    {
      id: "roles",
      header: "Roles",
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1">
          {row.original.roleIds.map((roleId) => (
            <Badge key={roleId} variant="secondary">
              {roleNames.get(roleId) ?? "Unknown role"}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) =>
        row.original.status === "suspended" ? (
          <Badge variant="destructive">Suspended</Badge>
        ) : (
          <span className="text-sm">Active</span>
        ),
    },
    {
      id: "joined",
      header: "Joined",
      cell: ({ row }) => (
        <span className="text-muted-foreground text-sm">{formatDate(row.original.joinedAt, timeZone)}</span>
      ),
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => {
        const member = row.original;
        const canEditRoles =
          canManageRoles && member.status === "active" && (member.isSelf || member.manageable);
        const canChangeStatus = canRemove && !member.isSelf && member.manageable;
        if (!canEditRoles && !canChangeStatus) return null;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={`Actions for ${member.name}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>{member.name}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {canEditRoles ? (
                <DropdownMenuItem
                  onSelect={() => {
                    setSelectedRoles(member.roleIds);
                    setPendingAction({ kind: "roles", member });
                  }}
                >
                  Change roles
                </DropdownMenuItem>
              ) : null}
              {canChangeStatus ? (
                <>
                  <DropdownMenuItem
                    onSelect={() =>
                      setPendingAction({
                        kind: member.status === "active" ? "suspend" : "reactivate",
                        member,
                      })
                    }
                  >
                    {member.status === "active" ? "Suspend" : "Reactivate"}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    variant="destructive"
                    onSelect={() => setPendingAction({ kind: "remove", member })}
                  >
                    Remove from organization
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  const target = pendingAction?.member;
  const confirmKind = pendingAction && pendingAction.kind !== "roles" ? pendingAction.kind : null;

  return (
    <>
      <DataTable
        columns={columns}
        data={members}
        getRowId={(member) => member.id}
        caption="Organization members"
        empty="No members."
        rowClassName={(member) =>
          member.id === highlightId
            ? "bg-accent/60"
            : member.status === "suspended"
              ? "opacity-70"
              : undefined
        }
      />

      <Dialog open={pendingAction?.kind === "roles"} onOpenChange={(open) => (!open ? close() : undefined)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Roles for {target?.name}</DialogTitle>
            <DialogDescription>
              Permissions from all selected roles are combined. Changes apply immediately.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            {roles.map((role) => {
              const checked = selectedRoles.includes(role.id);
              const held = target?.roleIds.includes(role.id) ?? false;
              return (
                <Field key={role.id} orientation="horizontal" data-disabled={!role.grantable}>
                  <Checkbox
                    id={`member-role-${role.id}`}
                    checked={checked}
                    disabled={!role.grantable}
                    onCheckedChange={(next) =>
                      setSelectedRoles((current) =>
                        next === true ? [...current, role.id] : current.filter((id) => id !== role.id),
                      )
                    }
                  />
                  <FieldLabel htmlFor={`member-role-${role.id}`} className="font-normal">
                    {role.name}
                    {!role.grantable ? (
                      <span className="text-muted-foreground text-xs">
                        {held ? " (you cannot remove this role)" : " (includes permissions you do not have)"}
                      </span>
                    ) : null}
                  </FieldLabel>
                </Field>
              );
            })}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button
              disabled={action.pending || selectedRoles.length === 0}
              onClick={() =>
                target &&
                action.run(
                  () => setMemberRolesAction(orgSlug, target.id, selectedRoles),
                  done("Roles updated."),
                )
              }
            >
              {action.pending ? <Spinner /> : null}
              Save roles
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmKind !== null} onOpenChange={(open) => (!open ? close() : undefined)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmKind === "suspend"
                ? `Suspend ${target?.name}?`
                : confirmKind === "reactivate"
                  ? `Reactivate ${target?.name}?`
                  : `Remove ${target?.name}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmKind === "suspend"
                ? "They lose access immediately but keep their roles, so you can reactivate them later."
                : confirmKind === "reactivate"
                  ? "They regain access with their existing roles."
                  : "They lose access immediately and their roles and team memberships are removed. They need a new invitation to rejoin."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant={confirmKind === "reactivate" ? "default" : "destructive"}
              disabled={action.pending}
              onClick={(event) => {
                event.preventDefault();
                if (!target) return;
                if (confirmKind === "remove")
                  action.run(() => removeMemberAction(orgSlug, target.id), done("Member removed."));
                else
                  action.run(
                    () =>
                      setMemberStatusAction(
                        orgSlug,
                        target.id,
                        confirmKind === "suspend" ? "suspended" : "active",
                      ),
                    done(confirmKind === "suspend" ? "Member suspended." : "Member reactivated."),
                  );
              }}
            >
              {action.pending ? <Spinner /> : null}
              {confirmKind === "suspend" ? "Suspend" : confirmKind === "reactivate" ? "Reactivate" : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
