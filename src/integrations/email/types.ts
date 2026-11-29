export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Groups messages in provider dashboards and logs, e.g. "invitation". */
  category: string;
}

export interface EmailDelivery {
  /** False when the console adapter handled the message, so nothing was delivered. */
  delivered: boolean;
  providerMessageId?: string;
}

export interface EmailProvider {
  readonly name: "resend" | "console";
  send(message: EmailMessage): Promise<EmailDelivery>;
}
