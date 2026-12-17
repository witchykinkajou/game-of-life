import { expect, test as setup } from "@playwright/test";
import { E2E_SECRETS, SIGNED_IN_STATE } from "./secrets";

// Runs first at each width (playwright.config.ts): signs in through the form
// and saves the cookie, so every spec after it starts signed in.
setup("sign in", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Passphrase").fill(E2E_SECRETS.APP_PASSPHRASE);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/");
  await page.context().storageState({ path: SIGNED_IN_STATE });
});
