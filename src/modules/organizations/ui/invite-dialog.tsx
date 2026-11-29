"use client";

import { UserPlus } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { type InvitableRole, InviteMemberForm } from "@/modules/organizations/ui/invite-member-form";

/** Opened by the button or by `?invite=1` (used by the command palette and dashboard). */
export function InviteDialog({
  orgSlug,
  roles,
  defaultOpen,
}: {
  orgSlug: string;
  roles: InvitableRole[];
  defaultOpen: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(defaultOpen);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) router.replace(pathname);
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <UserPlus />
          Invite member
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Invite a member</DialogTitle>
          <DialogDescription>
            They receive an email link that expires in 7 days and must sign in with this address to accept.
          </DialogDescription>
        </DialogHeader>
        {open ? <InviteMemberForm orgSlug={orgSlug} roles={roles} /> : null}
      </DialogContent>
    </Dialog>
  );
}
