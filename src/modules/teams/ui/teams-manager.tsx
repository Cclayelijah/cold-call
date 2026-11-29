"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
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
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import type { ActionResult } from "@/lib/errors";
import { cn } from "@/lib/utils";
import {
  createTeamAction,
  deleteTeamAction,
  setTeamMembersAction,
  updateTeamAction,
} from "@/modules/teams/application/actions";
import { teamSchema } from "@/modules/teams/domain/schemas";

export interface TeamItem {
  id: string;
  name: string;
  description: string | null;
  memberIds: string[];
}

export interface TeamMemberOption {
  id: string;
  name: string;
}

interface TeamsManagerProps {
  orgSlug: string;
  teams: TeamItem[];
  /** Null when the viewer cannot see the member directory. */
  members: TeamMemberOption[] | null;
  canManage: boolean;
  highlightId?: string;
}

type Values = z.input<typeof teamSchema>;
type Editing = { mode: "create" } | { mode: "edit"; team: TeamItem } | null;

export function TeamsManager({ orgSlug, teams, members, canManage, highlightId }: TeamsManagerProps) {
  const [editing, setEditing] = useState<Editing>(null);
  const memberNames = new Map((members ?? []).map((member) => [member.id, member.name]));

  return (
    <>
      {canManage ? (
        <div className="flex justify-end">
          <Button onClick={() => setEditing({ mode: "create" })}>
            <Plus />
            New team
          </Button>
        </div>
      ) : null}
      {teams.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Users />
            </EmptyMedia>
            <EmptyTitle>No teams yet</EmptyTitle>
            <EmptyDescription>
              Teams group members for reporting and assignment in later phases.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {teams.map((team) => (
            <Card
              key={team.id}
              id={`team-${team.id}`}
              className={cn(team.id === highlightId && "ring-ring ring-2")}
            >
              <CardHeader>
                <CardTitle>{team.name}</CardTitle>
                {team.description ? <CardDescription>{team.description}</CardDescription> : null}
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground mb-2 text-sm">
                  {team.memberIds.length} {team.memberIds.length === 1 ? "member" : "members"}
                </p>
                {members ? (
                  <div className="flex flex-wrap gap-1">
                    {team.memberIds.map((memberId) => (
                      <Badge key={memberId} variant="secondary">
                        {memberNames.get(memberId) ?? "Former member"}
                      </Badge>
                    ))}
                  </div>
                ) : null}
              </CardContent>
              {canManage ? (
                <CardFooter className="justify-end gap-2">
                  <Button variant="outline" size="sm" onClick={() => setEditing({ mode: "edit", team })}>
                    Edit
                  </Button>
                  <DeleteTeamButton orgSlug={orgSlug} team={team} />
                </CardFooter>
              ) : null}
            </Card>
          ))}
        </div>
      )}
      <Dialog open={editing !== null} onOpenChange={(open) => (!open ? setEditing(null) : undefined)}>
        <DialogContent className="sm:max-w-lg">
          {editing ? (
            <TeamForm
              key={editing.mode === "edit" ? editing.team.id : "new"}
              orgSlug={orgSlug}
              team={editing.mode === "edit" ? editing.team : undefined}
              members={members}
              onDone={() => setEditing(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function TeamForm({
  orgSlug,
  team,
  members,
  onDone,
}: {
  orgSlug: string;
  team?: TeamItem;
  members: TeamMemberOption[] | null;
  onDone: () => void;
}) {
  const router = useRouter();
  const action = useAction();
  const [selected, setSelected] = useState<string[]>(team?.memberIds ?? []);
  const form = useForm<Values>({
    resolver: zodResolver(teamSchema),
    defaultValues: { name: team?.name ?? "", description: team?.description ?? "" },
  });

  const onSubmit = form.handleSubmit((values) =>
    action.run(
      async (): Promise<ActionResult> => {
        let teamId: string;
        if (team) {
          const updated = await updateTeamAction(orgSlug, team.id, values);
          if (!updated.ok) return updated;
          teamId = team.id;
        } else {
          const created = await createTeamAction(orgSlug, values);
          if (!created.ok) return created;
          teamId = created.data.teamId;
        }
        return members ? setTeamMembersAction(orgSlug, teamId, selected) : { ok: true, data: undefined };
      },
      {
        form,
        success: team ? "Team saved." : "Team created.",
        onSuccess: () => {
          onDone();
          router.refresh();
        },
      },
    ),
  );

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{team ? `Edit ${team.name}` : "New team"}</DialogTitle>
        <DialogDescription>Teams do not grant permissions. Access comes from roles.</DialogDescription>
      </DialogHeader>
      <FieldGroup>
        <TextField control={form.control} name="name" label="Name" autoFocus />
        <TextField control={form.control} name="description" label="Description" multiline />
        {members ? (
          <FieldSet>
            <FieldLegend variant="label">Members</FieldLegend>
            <div className="grid max-h-60 gap-2 overflow-y-auto rounded-md border p-3">
              {members.length === 0 ? (
                <p className="text-muted-foreground text-sm">No active members.</p>
              ) : null}
              {members.map((member) => (
                <Field key={member.id} orientation="horizontal">
                  <Checkbox
                    id={`team-member-${member.id}`}
                    checked={selected.includes(member.id)}
                    onCheckedChange={(checked) =>
                      setSelected((current) =>
                        checked === true ? [...current, member.id] : current.filter((id) => id !== member.id),
                      )
                    }
                  />
                  <FieldLabel htmlFor={`team-member-${member.id}`} className="font-normal">
                    {member.name}
                  </FieldLabel>
                </Field>
              ))}
            </div>
          </FieldSet>
        ) : null}
      </FieldGroup>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={action.pending}>
          {action.pending ? <Spinner /> : null}
          {team ? "Save team" : "Create team"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function DeleteTeamButton({ orgSlug, team }: { orgSlug: string; team: TeamItem }) {
  const router = useRouter();
  const action = useAction();
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-destructive">
          Delete
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {team.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            Members stay in the organization and keep their roles.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={action.pending}
            onClick={() =>
              action.run(() => deleteTeamAction(orgSlug, team.id), {
                success: "Team deleted.",
                onSuccess: () => router.refresh(),
              })
            }
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
