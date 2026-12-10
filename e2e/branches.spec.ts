import { expect, test, type Page } from "@playwright/test";
import { reportShots } from "./shots";

async function noHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBe(0);
}

async function fillLevel(
  page: Page,
  n: number,
  level: { title: string; finish: string; tracker?: string; count?: string; kind?: "of the last" | "in total"; window?: string; xp?: string },
): Promise<void> {
  const row = page.getByRole("group", { name: `Level ${String(n)}` });
  await row.getByLabel("Title").fill(level.title);
  await row.getByLabel("Finish line").fill(level.finish);
  if (level.tracker !== undefined) await row.getByLabel("Tracker").fill(level.tracker);
  if (level.count !== undefined) await row.getByLabel("How many").fill(level.count);
  if (level.kind !== undefined) await row.getByLabel("Counted").selectOption({ label: level.kind });
  if (level.window !== undefined) await row.getByLabel("Days").fill(level.window);
  if (level.xp !== undefined) await row.getByLabel("XP").fill(level.xp);
}

test("an area on the home screen opens its add-branch form", async ({ page }, testInfo) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Physical health" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Add a branch" })).toBeVisible();
  await expect(page.getByText("Physical health")).toBeVisible();
  await expect(page.getByRole("group", { name: /^Level \d$/ })).toHaveCount(3);
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-149-empty-form");
});

test("a 4-level branch can be filled in and saved", async ({ page }, testInfo) => {
  await page.goto("/areas/physical-health/branches/new");
  await page.getByLabel("Branch name").fill("Run a 5K");
  await page.getByLabel("Goal (optional)").fill("Run a 5K without stopping");
  await fillLevel(page, 1, { title: "Walk 20 minutes", finish: "Walked 20 minutes, 3 of the last 7 days", tracker: "Walked 20 minutes", count: "3", kind: "of the last", window: "7", xp: "20" });
  await fillLevel(page, 2, { title: "Run a mile", finish: "Ran a mile without stopping", xp: "40" });
  await fillLevel(page, 3, { title: "Run 3K", finish: "Ran 3K without stopping", xp: "80" });
  await page.getByRole("button", { name: "Add a level" }).click();
  await expect(page.getByRole("group", { name: /^Level \d$/ })).toHaveCount(4);
  await expect(page.getByRole("group", { name: "Level 1" }).getByLabel("Title")).toHaveValue("Walk 20 minutes");
  await fillLevel(page, 4, { title: "Run a 5K", finish: "Ran 5K without stopping", xp: "150" });
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-149-filled-form");

  await page.getByRole("button", { name: "Save branch" }).click();
  await expect(page).toHaveURL(/\/branches\/\d+$/);
  await expect(page.getByRole("heading", { level: 1, name: "Run a 5K" })).toBeVisible();
  const levels = page.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 2 }) });
  await expect(levels).toHaveCount(4);
  await expect(levels.nth(0)).toContainText("Available");
  await expect(levels.nth(0)).toContainText("Walked 20 minutes: 3 of the last 7 days");
  for (const i of [1, 2, 3]) await expect(levels.nth(i)).toContainText("Locked");
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-149-saved-branch");

  await page.getByRole("link", { name: "Home" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Game of Life" })).toBeVisible();
});

test("a tracker saved before is offered when the next branch is added", async ({ page, request }) => {
  const saved = await request.post("/areas/money/branches", {
    form: { rows: "1", name: "Spend less", "title-0": "Track spending", "finish-0": "Logged 20 days", "tracker-0": "Logged spending", "count-0": "20", "kind-0": "total", "xp-0": "40" },
    maxRedirects: 0,
  });
  expect(saved.status()).toBe(303);
  await page.goto("/areas/money/branches/new");
  const labels = await page.locator("datalist#trackers option").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("value")));
  expect(labels).toContain("Logged spending");
});

test("Enter or the Go key saves the branch", async ({ page }) => {
  await page.goto("/areas/work/branches/new");
  await page.getByLabel("Branch name").fill("Tidy the desk");
  await fillLevel(page, 1, { title: "Clear the desk", finish: "Nothing on it but the laptop", xp: "20" });
  await page.getByRole("group", { name: "Level 1" }).getByLabel("Finish line").press("Enter");
  await expect(page).toHaveURL(/\/branches\/\d+$/);
  await expect(page.getByRole("heading", { level: 1, name: "Tidy the desk" })).toBeVisible();
});

test("an effort-area branch page shows no XP", async ({ page }, testInfo) => {
  await page.goto("/areas/faith-and-spirituality/branches/new");
  await page.getByLabel("Branch name").fill("Ten quiet minutes");
  await fillLevel(page, 1, { title: "Ten quiet minutes", finish: "5 of the last 7 days", tracker: "Sat quietly", count: "5", kind: "of the last", window: "7" });
  await fillLevel(page, 2, { title: "A reading plan", finish: "Finished a 30-day plan" });
  await page.getByRole("button", { name: "Save branch" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Ten quiet minutes" })).toBeVisible();
  await expect(page.locator("main")).toContainText("Sat quietly: 5 of the last 7 days");
  await expect(page.locator("main")).not.toContainText("XP");
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-149-branch-effort");
});

test("an effort-area form has no XP field", async ({ page }, testInfo) => {
  await page.goto("/areas/faith-and-spirituality/branches/new");
  await expect(page.getByRole("heading", { level: 1, name: "Add a branch" })).toBeVisible();
  await expect(page.getByLabel("XP")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("XP");
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-149-effort-form");
});

test("a form with mistakes says what to fix next to each field", async ({ page }, testInfo) => {
  await page.goto("/areas/physical-health/branches/new");
  await fillLevel(page, 1, { title: "Walk 20 minutes", finish: "", tracker: "Walked", count: "9", window: "7" });
  await page.getByRole("button", { name: "Save branch" }).click();
  await expect(page.getByText("Check the fields marked below.")).toBeVisible();
  await expect(page.getByText("Give the branch a name.")).toBeVisible();
  const level = page.getByRole("group", { name: "Level 1" });
  await expect(level.getByText("Write this level's finish line.")).toBeVisible();
  await expect(level.getByText("A target can't ask for more days than its window has.")).toBeVisible();
  await expect(level.getByText("XP is a whole number, 1 or more.")).toBeVisible();
  await expect(level.getByLabel("Title")).toHaveValue("Walk 20 minutes");
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-149-errors");
});

test("a very long level title wraps on the branch page", async ({ page }, testInfo) => {
  const long =
    "Walk twenty minutes after dinner around the block with the dog, rain or shine, and write one line about it in the notebook by the door before bed";
  await page.goto("/areas/home/branches/new");
  await page.getByLabel("Branch name").fill("A very long title");
  await fillLevel(page, 1, { title: long, finish: "Done for two weeks", xp: "40" });
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-149-long-title-form");
  await page.getByRole("button", { name: "Save branch" }).click();
  await expect(page.getByRole("heading", { level: 2, name: long })).toBeVisible();
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-149-long-title-branch");
});
