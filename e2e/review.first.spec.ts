import { expect, test } from "@playwright/test";
import { noHorizontalScroll, onFirstScreen } from "./page";
import { reportShots } from "./shots";

// The Sunday review (B-158) on the empty first-run database: every section's
// one calm sentence. The project sets the width.

test("the home screen links to the Sunday review on the first screen", async ({ page }) => {
  await page.goto("/");
  const link = page.getByRole("link", { name: "Sunday review" });
  await onFirstScreen(page, link);
  const box = await link.boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(44);
  await link.click();
  await expect(page).toHaveURL(/\/review$/);
  await expect(page.getByRole("heading", { level: 1, name: "Sunday review" })).toBeVisible();
});

test("an empty review says each thing once, calmly", async ({ page }, testInfo) => {
  await page.goto("/review");
  const lines: [string, string][] = [
    ["Check-ins", "No check-ins this week yet."],
    ["Finished this week", "Nothing finished this week."],
    ["Active", "Nothing active right now."],
    ["Worth a look", "Nothing has gone quiet."],
    ["Ready to start", "Nothing to start right now."],
  ];
  for (const [heading, line] of lines) await expect(page.getByRole("region", { name: heading })).toContainText(line);
  await expect(page.locator("body")).not.toContainText(/streak|missed|behind|overdue/i);
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-158-review-empty");
  await page.getByRole("link", { name: "Home" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /^Level \d+$/ })).toBeVisible();
});
