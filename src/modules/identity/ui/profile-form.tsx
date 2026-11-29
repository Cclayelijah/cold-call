"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRef } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";

import { TextField } from "@/components/forms/form-field";
import { TimeZoneField } from "@/components/forms/time-zone-field";
import { useAction } from "@/components/forms/use-action";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { createClient } from "@/lib/supabase/client";
import { setAvatarAction, updateProfileAction } from "@/modules/identity/application/account-actions";
import { profileSchema } from "@/modules/identity/domain/schemas";
import { initials } from "@/modules/shell/domain/shell";

const AVATAR_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};
const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

export function AvatarEditor({
  userId,
  displayName,
  avatarUrl,
}: {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const upload = useAction();
  const remove = useAction();

  const onFile = (file: File) => {
    const extension = AVATAR_TYPES[file.type];
    if (!extension) return toast.error("Use a PNG, JPEG, WebP or GIF image.");
    if (file.size > AVATAR_MAX_BYTES) return toast.error("Images must be 2 MB or smaller.");
    const path = `${userId}/avatar-${Date.now()}.${extension}`;
    upload.run(
      async () => {
        const { error } = await createClient()
          .storage.from("avatars")
          .upload(path, file, { contentType: file.type, upsert: false });
        if (error)
          return {
            ok: false as const,
            error: { code: "INTERNAL" as const, message: "The image could not be uploaded." },
          };
        return setAvatarAction(path);
      },
      { success: "Profile photo updated." },
    );
  };

  return (
    <div className="flex items-center gap-4">
      <Avatar className="size-16">
        {avatarUrl ? <AvatarImage src={avatarUrl} alt="" /> : null}
        <AvatarFallback className="text-lg">{initials(displayName)}</AvatarFallback>
      </Avatar>
      <div className="flex flex-wrap gap-2">
        <input
          ref={inputRef}
          type="file"
          accept={Object.keys(AVATAR_TYPES).join(",")}
          className="sr-only"
          aria-label="Upload profile photo"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) onFile(file);
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={upload.pending}
          onClick={() => inputRef.current?.click()}
        >
          {upload.pending ? <Spinner /> : null}
          Upload photo
        </Button>
        {avatarUrl ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={remove.pending}
            onClick={() => remove.run(() => setAvatarAction(null), { success: "Profile photo removed." })}
          >
            Remove
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function ProfileForm({ defaults, email }: { defaults: z.input<typeof profileSchema>; email: string }) {
  const { pending, run } = useAction();
  const form = useForm<z.input<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: defaults,
  });

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit((values) =>
        run(() => updateProfileAction(values), { form, success: "Profile saved." }),
      )}
    >
      <FieldGroup>
        <TextField control={form.control} name="displayName" label="Full name" autoComplete="name" />
        <div className="space-y-1">
          <p className="text-sm font-medium">Email</p>
          <p className="text-muted-foreground text-sm">{email} (change it under Security)</p>
        </div>
        <TimeZoneField
          control={form.control}
          name="timeZone"
          description="Dates and times are shown in this zone."
        />
      </FieldGroup>
      <Button type="submit" disabled={pending}>
        {pending ? <Spinner /> : null}
        Save profile
      </Button>
    </form>
  );
}
