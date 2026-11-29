"use client";

import { useAction } from "@/components/forms/use-action";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  acceptInvitationAction,
  acceptInvitationByIdAction,
} from "@/modules/organizations/application/invitation-actions";

type Target = { token: string } | { invitationId: string };

export function AcceptInvitationButton({ target, className }: { target: Target; className?: string }) {
  const { pending, run } = useAction();
  return (
    <Button
      type="button"
      className={className}
      disabled={pending}
      onClick={() =>
        run(() =>
          "token" in target
            ? acceptInvitationAction(target.token)
            : acceptInvitationByIdAction(target.invitationId),
        )
      }
    >
      {pending ? <Spinner /> : null}
      Accept invitation
    </Button>
  );
}
