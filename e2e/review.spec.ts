import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { addBranch } from "./data";
import { E2E_STATE } from "./env";
import { noHorizontalScroll } from "./page";
import { reportShots } from "./shots";

// The Sunday review (B-158): a busy week, a stalled full-game level and a quiet
// effort one. Titles and trackers are this spec's own: the database is shared
// with the specs before it, so cards are found by title.

test.describe.configure({ mode: "serial" });

// Local only: the e2e server's own D1 state, never --remote.
function wrangler(...args: string[]): void {
  execFileSync("wrangler", ["d1", "execute", "DB", "--local", "--persist-to", E2E_STATE, "--yes", ...args], {
    stdio: "pipe",
    env: { ...process.env, WRANGLER_SEND_METRICS: "false" },
  });
}

/** Moves an active level's open span back 15 days, as if started then (runbook: the clock-free test). */
function startedFifteenDaysAgo(title: string): void {
  // Titles are this spec's own, so the title finds one level.
  wrangler(
    "--command",
    `UPDATE active_spans SET from_day = date(from_day, '-15 days') WHERE to_day IS NULL AND node_id = (SELECT id FROM nodes WHERE title = '${title}')`,
  );
}

const region = (page: Page, name: string) => page.getByRole("region", { name });
const item = (page: Page, heading: string, title: string) => region(page, heading).getByRole("listitem").filter({ hasText: title });

async function tap(page: Page, action: "Start" | "Finish", title: string): Promise<void> {
  await page.getByRole("button", { name: `${action}: ${title}` }).click();
  await expect(page).toHaveURL(/\/(\?finished=\d+)?$/);
}

test.beforeAll(async ({ request }) => {
  await addBranch(request, "physical-health", "Review: swimming", [
    { title: "Swim ten laps", finish: "Swam ten laps twice", tracker: "Swam laps", count: "2", kind: "total", xp: "40" },
    { title: "Swim twenty laps", finish: "Swam twenty laps", xp: "80" },
  ]);
  await addBranch(request, "work", "Review: desk", [
    { title: "File the old papers", finish: "Every paper is filed", tracker: "Filed papers", count: "5", kind: "total", xp: "20" },
  ]);
  await addBranch(request, "marriage", "Review: evenings", [
    { title: "Walk together after dinner", finish: "Walked together 3 of the last 7 days", tracker: "Walked together", count: "3", kind: "rolling", window: "7" },
  ]);
});

test.afterAll(async ({ browser }, testInfo) => {
  // Shelves what this spec started, even after a failure, so no later spec starts at the cap.
  const baseURL = testInfo.project.use.baseURL;
  if (baseURL === undefined) throw new Error("no baseURL");
  const page = await browser.newPage({ baseURL });
  await page.goto("/");
  for (const title of ["File the old papers", "Walk together after dinner"]) {
    const shelve = page.getByRole("button", { name: `Shelve: ${title}` });
    if ((await shelve.count()) > 0) {
      await shelve.click();
      await expect(shelve).toHaveCount(0);
    }
  }
  await page.close();
});

test("a busy week: check-ins in words, a finish with its XP, and what's active and ready", async ({ page }, testInfo) => {
  await page.goto("/");
  await tap(page, "Start", "Swim ten laps");
  await page.getByRole("region", { name: "Today" }).getByRole("button", { name: "Swam laps", exact: true }).click();
  await expect(page.getByRole("button", { name: "Swam laps · In", exact: true })).toBeVisible();
  await tap(page, "Finish", "Swim ten laps");
  await tap(page, "Start", "File the old papers");

  await page.getByRole("link", { name: "Sunday review" }).click();
  await expect(region(page, "Check-ins")).toContainText("Swam laps: 1 of the last 7 days");
  await expect(item(page, "Finished this week", "Swim ten laps")).toContainText("Physical health · +40 XP");
  await expect(item(page, "Active", "File the old papers")).toContainText("Work · Started today");
  await expect(item(page, "Ready to start", "Swim twenty laps")).toContainText("Review: swimming · Physical health");
  await expect(region(page, "Worth a look")).not.toContainText("File the old papers");
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-158-review-busy");
});

test("a full-game level with no progress for 2 weeks is listed as stalled", async ({ page }, testInfo) => {
  startedFifteenDaysAgo("File the old papers");
  await page.goto("/review");
  await expect(item(page, "Worth a look", "File the old papers")).toContainText("Work · Stalled: no progress on its target for 2 weeks.");
  await expect(item(page, "Active", "File the old papers")).toContainText("Started 15 days ago");
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-158-review-stalled");
});

test("a quiet effort level says so in words, with no XP and never stalled", async ({ page }, testInfo) => {
  await page.goto("/");
  await tap(page, "Start", "Walk together after dinner");
  startedFifteenDaysAgo("Walk together after dinner");
  await page.goto("/review");
  const quiet = item(page, "Worth a look", "Walk together after dinner");
  await expect(quiet).toContainText("Marriage · No check-ins on this one for 2 weeks.");
  await expect(quiet).not.toContainText(/stall|XP|%/i);
  await expect(item(page, "Active", "Walk together after dinner")).not.toContainText(/XP|%/);
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-158-review-effort-quiet");
});
