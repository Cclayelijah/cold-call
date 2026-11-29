"use server";

import { z } from "zod";

import { parseInput, runAction } from "@/lib/actions";
import { createClient } from "@/lib/supabase/server";
import { requireActionUser } from "@/modules/identity/application/session";
import { markNotificationsRead } from "@/modules/notifications/persistence/notifications";

const markReadSchema = z.union([z.literal("all"), z.array(z.uuid()).min(1).max(100)]);

export async function markNotificationsReadAction(ids: string[] | "all") {
  return runAction("notifications.markRead", async () => {
    const input = parseInput(markReadSchema, ids);
    const user = await requireActionUser();
    await markNotificationsRead(await createClient(), user.id, input);
  });
}
