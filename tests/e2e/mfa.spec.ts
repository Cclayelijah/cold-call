import { expect, type Page, test } from "@playwright/test";

import { createUser } from "./support/supabase";
import { nextTotp, totp, totpStep } from "./support/totp";
import { signIn } from "./support/ui";

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
}

test("enroll an authenticator, challenge at sign-in, then recover with a recovery code", async ({ page }) => {
  test.setTimeout(120_000);
  const user = await createUser("Mfa Tester");

  await signIn(page, user.email, user.password, "/account/security");
  await expect(page).toHaveURL(/\/account\/security$/);
  await page.getByRole("button", { name: "Set up authenticator app" }).click();
  const secret = (await page.locator("code").first().textContent())?.trim() ?? "";
  expect(secret).toMatch(/^[A-Z2-7]+=*$/);

  const enrollStep = totpStep();
  await page.getByLabel("Verification code").fill(totp(secret, enrollStep));
  const codeItems = page.getByRole("list", { name: "Recovery codes" }).getByRole("listitem");
  await expect(codeItems).toHaveCount(10);
  const codes = await codeItems.allTextContents();
  await page.getByRole("button", { name: "I saved these codes" }).click();
  await expect(page.getByText(/10 of 10 recovery codes remaining/)).toBeVisible();

  await signOut(page);
  await signIn(page, user.email, user.password);
  await expect(page).toHaveURL(/\/mfa/);
  await expect(page).not.toHaveURL(/\/o\//);
  // A wrong code is rejected without leaving the challenge.
  await page.getByLabel("Authentication code").fill("000000");
  await expect(page).toHaveURL(/\/mfa/);
  const { code } = await nextTotp(secret, enrollStep);
  await page.getByLabel("Authentication code").fill(code);
  await expect(page).not.toHaveURL(/\/mfa/);

  await page.goto("/account/security");
  await signOut(page);
  await signIn(page, user.email, user.password);
  await expect(page).toHaveURL(/\/mfa/);
  await page.getByRole("button", { name: "Use a recovery code instead" }).click();
  await page.getByLabel("Recovery code").fill(codes[0]!);
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page).toHaveURL(/\/account\/security\?mfa=reset/);
  await expect(page.getByRole("button", { name: "Set up authenticator app" })).toBeVisible();
});
