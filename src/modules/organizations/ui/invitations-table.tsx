"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { DataTable, type DataTableColumn } from "@/components/data-table/data-table";
import { useAction } from "@/components/forms/use-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDate } from "@/lib/format";
import {
  type IssuedInvitation,
  resendInvitationAction,
  revokeInvitationAction,
} from "@/modules/organizations/application/invitation-actions";
import { InviteLinkNotice } from "@/modules/organizations/ui/invite-member-form";

export interface InvitationListItem {
  id: string;
  email: string;
  status: "pending" | "expired";
  expiresAt: string;
  roleNames: string[];
  invitedBy: string | null;
}

export function InvitationsTable({
  orgSlug,
  invitations,
  timeZone,
}: {
  orgSlug: string;
  invitations: InvitationListItem[];
  timeZone: string;
}) {
  const router = useRouter();
  const resend = useAction();
  const revoke = useAction();
  const [issued, setIssued] = useState<{ result: IssuedInvitation; email: string } | null>(null);

  const columns: DataTableColumn<InvitationListItem>[] = [
    {
      id: "email",
      header: "Email",
      cell: ({ row }) => (
        <div>
          <p className="font-medium">{row.original.email}</p>
          {row.original.invitedBy ? (
            <p className="text-muted-foreground text-xs">Invited by {row.original.invitedBy}</p>
          ) : null}
        </div>
      ),
    },
    {
      id: "roles",
      header: "Roles",
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1">
          {row.original.roleNames.map((name) => (
            <Badge key={name} variant="secondary">
              {name}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) =>
        row.original.status === "expired" ? (
          <Badge variant="outline">Expired</Badge>
        ) : (
          <span className="text-muted-foreground text-sm">
            Expires {formatDate(row.original.expiresAt, timeZone)}
          </span>
        ),
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <div className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            disabled={resend.pending}
            onClick={() =>
              resend.run(() => resendInvitationAction(orgSlug, row.original.id), {
                onSuccess: (result) => {
                  setIssued({ result, email: row.original.email });
                  router.refresh();
                },
              })
            }
          >
            Resend
          </Button>
          {row.original.status === "pending" ? (
            <Button
              variant="ghost"
              size="sm"
              className="text-destructive"
              disabled={revoke.pending}
              onClick={() =>
                revoke.run(() => revokeInvitationAction(orgSlug, row.original.id), {
                  success: "Invitation revoked.",
                  onSuccess: () => router.refresh(),
                })
              }
            >
              Revoke
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <>
      <DataTable
        columns={columns}
        data={invitations}
        getRowId={(invitation) => invitation.id}
        caption="Open invitations"
        empty="No open invitations."
      />
      <Dialog open={issued !== null} onOpenChange={(open) => (!open ? setIssued(null) : undefined)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invitation resent</DialogTitle>
          </DialogHeader>
          {issued ? <InviteLinkNotice issued={issued.result} email={issued.email} /> : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
