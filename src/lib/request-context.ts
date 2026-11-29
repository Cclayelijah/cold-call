import "server-only";

import { headers } from "next/headers";

import { logger, type Logger } from "@/lib/logger";

export async function getRequestId(): Promise<string | undefined> {
  return (await headers()).get("x-request-id") ?? undefined;
}

export async function getRequestLogger(bindings: Record<string, unknown> = {}): Promise<Logger> {
  return logger.child({ requestId: await getRequestId(), ...bindings });
}
