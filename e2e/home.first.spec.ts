import { expect, test } from "@playwright/test";
import { noHorizontalScroll } from "./page";
import { reportShots } from "./shots";

// A *.first.spec.ts: runs before every other spec at its width
// (playwright.config.ts), on a database with no branches yet.
test("first run: the home screen says there are no branches and links to add one", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Level 1" })).toBeVisible();
  await expect(page.getByText("0 of 100 XP to level 2")).toBeVisible();
  await expect(page.getByText("No branches yet.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Active" })).toHaveCount(0);
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-150-empty");

  await page.getByRole("link", { name: "Add a branch" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "All areas" })).toBeVisible();
});
