import type { EmailMessage } from "./types";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

export function invitationEmail(input: {
  to: string;
  organizationName: string;
  inviterName: string;
  acceptUrl: string;
  expiresAt: Date;
}): EmailMessage {
  const expires = input.expiresAt.toUTCString();
  const subject = `${input.inviterName} invited you to ${input.organizationName} on Cold Call Complex`;
  const text = [
    `${input.inviterName} invited you to join ${input.organizationName} on Cold Call Complex.`,
    "",
    `Accept the invitation: ${input.acceptUrl}`,
    "",
    `This link expires ${expires}. Sign in or create an account with ${input.to} to accept.`,
    "If you were not expecting this invitation, you can ignore this email.",
  ].join("\n");
  const html = `<!doctype html>
<html><body style="font-family:system-ui,sans-serif;line-height:1.5;color:#111">
  <p><strong>${escapeHtml(input.inviterName)}</strong> invited you to join <strong>${escapeHtml(input.organizationName)}</strong> on Cold Call Complex.</p>
  <p><a href="${escapeHtml(input.acceptUrl)}" style="display:inline-block;padding:10px 16px;background:#111;color:#fff;border-radius:6px;text-decoration:none">Accept invitation</a></p>
  <p style="color:#555;font-size:14px">This link expires ${escapeHtml(expires)}. Sign in or create an account with ${escapeHtml(input.to)} to accept. If you were not expecting this invitation, you can ignore this email.</p>
</body></html>`;
  return { to: input.to, subject, text, html, category: "invitation" };
}
