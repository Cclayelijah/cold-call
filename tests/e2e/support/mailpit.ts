const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://127.0.0.1:55324";

interface MailpitSummary {
  ID: string;
  Subject: string;
  Created: string;
}

async function latestMessageTo(email: string, subjectIncludes: string): Promise<string | null> {
  const search = await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
  if (!search.ok)
    throw new Error(`Mailpit search failed with ${search.status}. Is the local Supabase stack running?`);
  const { messages } = (await search.json()) as { messages: MailpitSummary[] };
  const match = messages
    .filter((message) => message.Subject.toLowerCase().includes(subjectIncludes.toLowerCase()))
    .sort((a, b) => b.Created.localeCompare(a.Created))[0];
  if (!match) return null;
  const message = await fetch(`${MAILPIT_URL}/api/v1/message/${match.ID}`);
  const { HTML } = (await message.json()) as { HTML: string };
  return HTML;
}

/**
 * Waits for a Supabase Auth email and returns its confirmation path. Emails link to the configured
 * site URL; tests rebuild the path on Playwright's base URL so the dev server port does not matter.
 */
export async function waitForAuthLink(
  email: string,
  subjectIncludes: string,
  timeoutMs = 20_000,
): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const html = await latestMessageTo(email, subjectIncludes);
    const href = html ? /href="[^"]*?(\/auth\/confirm\?[^"]+)"/.exec(html)?.[1] : undefined;
    if (href) return href.replaceAll("&amp;", "&");
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`No "${subjectIncludes}" email for ${email} within ${timeoutMs} ms.`);
}
