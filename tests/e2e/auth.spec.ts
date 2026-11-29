import { expect, test } from "@playwright/test";

import { slugify } from "@/lib/slug";

import { waitForAuthLink } from "./support/mailpit";
import { createUser, uniqueEmail } from "./support/supabase";
import { signIn, signOut } from "./support/ui";

test("sign up, confirm email, onboard, sign out and sign back in", async ({ page }) => {
  const email = uniqueEmail("signup");
  const password = "Prospect-2026-pass";

  await page.goto("/signup");
  await page.getByLabel("Full name").fill("Avery Signup");
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/verify-email/);

  await page.goto(await waitForAuthLink(email, "Confirm your Cold Call Complex account"));
  await expect(page).toHaveURL(/\/onboarding$/);

  await expect(page.getByLabel("Full name")).toHaveValue("Avery Signup");
  await page.getByRole("button", { name: "Continue" }).click();
  const orgName = `Avery Outbound ${Date.now().toString(36)}`;
  await page.getByLabel("Organization name").fill(orgName);
  await page.getByRole("button", { name: "Create and continue" }).click();
  await expect(page.getByText("Create your first project")).toBeVisible();
  await page.getByRole("button", { name: "Skip for now" }).click();
  await page.getByRole("button", { name: "Finish setup" }).click();
  const orgUrl = new RegExp(`/o/${slugify(orgName)}$`);
  await expect(page).toHaveURL(orgUrl);
  await expect(page.getByRole("heading", { name: "Welcome back, Avery" })).toBeVisible();

  await signOut(page, "Avery Signup");
  await signIn(page, email, password);
  await expect(page).toHaveURL(orgUrl);
});

test("an unconfirmed account cannot sign in", async ({ page }) => {
  const email = uniqueEmail("unconfirmed");
  await page.goto("/signup");
  await page.getByLabel("Full name").fill("Unconfirmed User");
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("Prospect-2026-pass");
  await page.getByLabel("Confirm password").fill("Prospect-2026-pass");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/verify-email/);

  await signIn(page, email, "Prospect-2026-pass");
  await expect(page.getByRole("button", { name: "Resend confirmation email" })).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test("wrong password shows a generic error", async ({ page }) => {
  const user = await createUser("Wrong Password");
  await signIn(page, user.email, "not-the-password-1");
  await expect(page.getByText("Incorrect email or password.")).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test("protected pages redirect to sign in and return afterwards", async ({ page }) => {
  const user = await createUser("Returning User");
  await page.goto("/account/preferences");
  await expect(page).toHaveURL(/\/login\?next=%2Faccount%2Fpreferences/);
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/account\/preferences$/);
});

test("password reset by email link", async ({ page }) => {
  const user = await createUser("Reset Password");
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(user.email);
  await page.getByRole("button", { name: "Send reset link" }).click();

  await page.goto(await waitForAuthLink(user.email, "Reset your Cold Call Complex password"));
  await expect(page).toHaveURL(/\/reset-password$/);
  await page.getByLabel("New password", { exact: true }).fill("Brand-new-pass-77");
  await page.getByLabel("Confirm new password").fill("Brand-new-pass-77");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page).toHaveURL(/\/(app|onboarding|organizations\/new)/);

  await page.context().clearCookies();
  await signIn(page, user.email, user.password);
  await expect(page.getByText("Incorrect email or password.")).toBeVisible();
  await signIn(page, user.email, "Brand-new-pass-77");
  await expect(page).not.toHaveURL(/\/login/);
});

test("sign-out rejects cross-site requests", async ({ request }) => {
  const response = await request.post("/auth/signout", {
    headers: { origin: "https://evil.test" },
    maxRedirects: 0,
  });
  expect(response.status()).toBe(403);
});
