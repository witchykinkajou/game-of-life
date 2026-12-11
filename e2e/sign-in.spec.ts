import { expect, test } from "@playwright/test";
import { noHorizontalScroll, onFirstScreen } from "./page";
import { E2E_SECRETS, SHORTCUT_HEADERS } from "./secrets";
import { reportShots } from "./shots";

// B-153. These start signed out: no saved cookie.
test.use({ storageState: { cookies: [], origins: [] } });

const WRONG = "That passphrase isn't right.";

test("signed out, the app opens on the sign-in page, styled, with its field on the first screen", async ({ page, request }, testInfo) => {
  for (const path of ["/", "/areas"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/sign-in");
  }
  await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
  const field = page.getByLabel("Passphrase");
  await expect(field).toHaveAttribute("type", "password");
  // The stylesheet loads without a session: the button is thumb-sized.
  const button = page.getByRole("button", { name: "Sign in" });
  expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await onFirstScreen(page, button);
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-153-sign-in");

  // Add to Home Screen works from here, before signing in: the manifest and icon load signed out.
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", "/apple-touch-icon.png");
  for (const path of ["/manifest.webmanifest", "/apple-touch-icon.png", "/app.css"]) {
    expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(200);
  }
});

test("a wrong passphrase gets one plain sentence beside the field, and no way in", async ({ page }, testInfo) => {
  await page.goto("/sign-in");
  await page.getByLabel("Passphrase").fill("a wrong guess");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/sign-in");
  await expect(page.getByText(WRONG)).toBeVisible();
  await expect(page.getByLabel("Passphrase")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("Passphrase")).toHaveValue("");
  await onFirstScreen(page, page.getByRole("button", { name: "Sign in" }));
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-153-wrong-passphrase");

  await page.goto("/");
  await expect(page).toHaveURL("/sign-in");
});

test("the right passphrase lands on the home screen, and Sign out goes back to sign-in", async ({ page }, testInfo) => {
  await page.goto("/sign-in");
  await page.getByLabel("Passphrase").fill(E2E_SECRETS.APP_PASSPHRASE);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { level: 1, name: /^Level \d+$/ })).toBeVisible();

  const signOut = page.getByRole("button", { name: "Sign out" });
  await signOut.scrollIntoViewIfNeeded();
  expect((await signOut.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await reportShots(page, testInfo, "B-153-signed-in");
  await signOut.click();
  await expect(page).toHaveURL("/sign-in");
  await page.goto("/");
  await expect(page).toHaveURL("/sign-in");
});

test("a Shortcut gets in with its token, and not without it", async ({ request }) => {
  const without = await request.post("/api/checkins", { data: { tracker: "no-such-tracker" } });
  expect(without.status()).toBe(401);
  const withToken = await request.post("/api/checkins", { data: { tracker: "no-such-tracker" }, headers: SHORTCUT_HEADERS });
  expect(withToken.status()).toBe(404);
});
