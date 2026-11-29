import "server-only";

import { Resend } from "resend";

import { getServerEnv } from "@/lib/env.server";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";

import type { EmailDelivery, EmailMessage, EmailProvider } from "./types";

export class ResendEmailProvider implements EmailProvider {
  readonly name = "resend" as const;
  private readonly client: Resend;

  constructor(
    apiKey: string,
    private readonly from: string,
  ) {
    this.client = new Resend(apiKey);
  }

  async send(message: EmailMessage): Promise<EmailDelivery> {
    const { data, error } = await this.client.emails.send({
      from: this.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
      tags: [{ name: "category", value: message.category }],
    });
    if (error) {
      logger.error("email delivery failed", {
        provider: this.name,
        category: message.category,
        error: error.message,
      });
      throw new AppError("INTERNAL", "The email could not be sent. Please try again.", { cause: error });
    }
    return { delivered: true, providerMessageId: data?.id };
  }
}

/** Development adapter: logs that a message would be sent, without its body (which may contain tokens). */
export class ConsoleEmailProvider implements EmailProvider {
  readonly name = "console" as const;

  async send(message: EmailMessage): Promise<EmailDelivery> {
    logger.info("email not sent (EMAIL_PROVIDER=console)", {
      to: message.to,
      subject: message.subject,
      category: message.category,
    });
    return { delivered: false };
  }
}

export function getEmailProvider(): EmailProvider {
  const env = getServerEnv();
  if (env.EMAIL_PROVIDER === "resend" && env.RESEND_API_KEY && env.EMAIL_FROM) {
    return new ResendEmailProvider(env.RESEND_API_KEY, env.EMAIL_FROM);
  }
  return new ConsoleEmailProvider();
}
