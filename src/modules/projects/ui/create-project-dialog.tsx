"use client";

import { Plus } from "lucide-react";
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
import { projectPath } from "@/lib/routes";
import { ProjectForm } from "@/modules/projects/ui/project-form";

/** Opened by the button or by `?create=1` (used by the command palette and dashboard). */
export function CreateProjectDialog({ orgSlug, defaultOpen }: { orgSlug: string; defaultOpen: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(defaultOpen);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next && defaultOpen) router.replace(pathname);
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Plus />
          New project
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New project</DialogTitle>
          <DialogDescription>Projects group a campaign, territory or client engagement.</DialogDescription>
        </DialogHeader>
        {open ? (
          <ProjectForm orgSlug={orgSlug} onSaved={(slug) => router.push(projectPath(orgSlug, slug))} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
