import { expect, test, type Page } from "@playwright/test";
import { addBranch } from "./data";
import { noHorizontalScroll, onFirstScreen } from "./page";
import { SHORTCUT_HEADERS } from "./secrets";
import { reportShots } from "./shots";

// One story, in order. It starts with nothing active, and afterAll shelves
// what it started, because the 3-active cap is shared with the specs after it.
test.describe.configure({ mode: "serial" });

const WALK = "Walked round the block";
const PRAY = "Prayed before breakfast";
const STRETCH = "Stretched for ten minutes after getting home from work";
const STRETCH_CODE = "stretched-for-ten-minutes-after-getting-home-from-work";

const today = (page: Page) => page.getByRole("region", { name: "Today" });
const activeCard = (page: Page, title: string) => page.getByRole("region", { name: "Active" }).getByRole("listitem").filter({ hasText: title });
const checkInButton = (page: Page, tracker: string) => today(page).getByRole("button", { name: tracker, exact: true });
const inButton = (page: Page, tracker: string) => today(page).getByRole("button", { name: `${tracker} · In`, exact: true });
const undoButton = (page: Page, tracker: string) => today(page).getByRole("button", { name: `Undo: ${tracker}` });

/**
 * Marks the page twice: the root element, which only a full reload replaces,
 * and an element inside <main>, which the script's update replaces. A test
 * waits for the second to go, so it never asserts before the tap has landed.
 */
async function mark(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.documentElement.dataset["kept"] = "yes";
    const before = document.createElement("span");
    before.dataset["before"] = "";
    document.querySelector("main")?.append(before);
  });
}

async function updatedInPlace(page: Page): Promise<void> {
  await expect(page.locator("main [data-before]")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.dataset["kept"])).toBe("yes");
}

test.beforeAll(async ({ request }) => {
  await addBranch(request, "physical-health", "Get outside", [
    { title: "Walk round the block", finish: "Walked round the block, 3 of the last 7 days", tracker: WALK, count: "3", kind: "rolling", window: "7", xp: "20" },
  ]);
  await addBranch(request, "faith-and-spirituality", "Quiet mornings", [
    { title: "Pray before breakfast", finish: "Prayed before breakfast, 5 of the last 7 days", tracker: PRAY, count: "5", kind: "rolling", window: "7" },
  ]);
  await addBranch(request, "home", "Tidy up", [{ title: "Clear the hall table", finish: "The hall table is clear", xp: "20" }]);
  await addBranch(request, "physical-health", "Loosen up", [
    { title: "Stretch after work", finish: "Stretched after work, 4 of the last 7 days", tracker: STRETCH, count: "4", kind: "rolling", window: "7", xp: "20" },
  ]);
});

test.afterAll(async ({ browser }, testInfo) => {
  // Runs even when a test failed, so the next spec never starts at the cap.
  const baseURL = testInfo.project.use.baseURL;
  if (baseURL === undefined) throw new Error("no baseURL");
  const page = await browser.newPage({ baseURL });
  await page.goto("/");
  const shelve = page.getByRole("button", { name: /^Shelve: / });
  while ((await shelve.count()) > 0) {
    const before = await shelve.count();
    await shelve.first().click();
    await expect(shelve).toHaveCount(before - 1);
  }
  await page.close();
});

test("each tracker an active node counts gets a button, and a node with no target gets none", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(today(page)).toHaveCount(0);
  for (const title of ["Walk round the block", "Pray before breakfast", "Clear the hall table"]) {
    await page.getByRole("button", { name: `Start: ${title}` }).click();
  }
  await expect(today(page).getByRole("button")).toHaveCount(2);
  await expect(checkInButton(page, WALK)).toBeVisible();
  await expect(checkInButton(page, PRAY)).toBeVisible();
  await expect(today(page)).not.toContainText("Clear the hall table");
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-151-before");
});

test("one tap checks in without a reload, the progress moves, and focus stays on the tracker", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(activeCard(page, "Walk round the block")).toContainText(`${WALK}: 0 of the last 7 days`);
  await mark(page);
  await checkInButton(page, WALK).click();
  await updatedInPlace(page);
  await expect(inButton(page, WALK)).toBeVisible();
  await expect(inButton(page, WALK)).toBeFocused();
  await expect(undoButton(page, WALK)).toBeVisible();
  await expect(activeCard(page, "Walk round the block")).toContainText(`${WALK}: 1 of the last 7 days`);
  await expect(page).toHaveURL(/\/$/);
  await expect(checkInButton(page, PRAY)).toBeVisible();
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-151-checked-in");
});

test("a second tap the same day changes nothing", async ({ page }) => {
  await page.goto("/");
  await mark(page);
  await inButton(page, WALK).click();
  await updatedInPlace(page);
  await expect(inButton(page, WALK)).toBeVisible();
  await expect(page.getByRole("status")).toHaveCount(0);
  await expect(activeCard(page, "Walk round the block")).toContainText(`${WALK}: 1 of the last 7 days`);
});

test("Undo takes today's check-in back, and it can be checked in again", async ({ page }, testInfo) => {
  await page.goto("/");
  await mark(page);
  await undoButton(page, WALK).click();
  await updatedInPlace(page);
  await expect(checkInButton(page, WALK)).toBeVisible();
  await expect(checkInButton(page, WALK)).toBeFocused();
  await expect(undoButton(page, WALK)).toHaveCount(0);
  await expect(activeCard(page, "Walk round the block")).toContainText(`${WALK}: 0 of the last 7 days`);
  await reportShots(page, testInfo, "B-151-undone");

  await mark(page);
  await checkInButton(page, WALK).click();
  await updatedInPlace(page);
  await expect(inButton(page, WALK)).toBeVisible();
});

test("if the script's request fails, the tap goes through as a plain form post", async ({ page }) => {
  await page.goto("/");
  let failed = false;
  await page.route("**/checkins/**", async (route) => {
    if (!failed && route.request().resourceType() === "fetch") {
      failed = true;
      await route.abort();
    } else {
      await route.fallback();
    }
  });
  await mark(page);
  await checkInButton(page, PRAY).click();
  await expect(inButton(page, PRAY)).toBeVisible();
  expect(failed).toBe(true);
  // A full reload: the mark on the root element is gone.
  expect(await page.evaluate(() => document.documentElement.dataset["kept"])).toBeUndefined();
  await page.unroute("**/checkins/**");
  await undoButton(page, PRAY).click();
  await expect(checkInButton(page, PRAY)).toBeVisible();
});

test.describe("without the script", () => {
  test.use({ javaScriptEnabled: false });

  test("the buttons still work as plain forms", async ({ page }, testInfo) => {
    await page.goto("/");
    await checkInButton(page, PRAY).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(inButton(page, PRAY)).toBeVisible();
    const card = activeCard(page, "Pray before breakfast");
    await expect(card).toContainText(`${PRAY}: 1 of the last 7 days`);
    await expect(card).not.toContainText("XP");
    await reportShots(page, testInfo, "B-151-effort-in");
    await undoButton(page, PRAY).click();
    await expect(checkInButton(page, PRAY)).toBeVisible();
  });
});

test("a page left open catches up when the app comes back to the front", async ({ page, request }) => {
  await page.goto("/");
  await expect(checkInButton(page, PRAY)).toBeVisible();
  expect((await request.post("/api/checkins", { data: { tracker: "prayed-before-breakfast" }, headers: SHORTCUT_HEADERS })).status()).toBe(201);
  await mark(page);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await updatedInPlace(page);
  await expect(inButton(page, PRAY)).toBeVisible();
});

test("a Shortcut check-in shows on the home screen, and three trackers fit the first screen", async ({ page, request }, testInfo) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Shelve: Clear the hall table" }).click();
  await page.getByRole("button", { name: "Start: Stretch after work" }).click();

  const res = await request.post("/api/checkins", { data: { tracker: STRETCH_CODE }, headers: SHORTCUT_HEADERS });
  expect(res.status()).toBe(201);
  expect(await res.text()).toBe(`${STRETCH}: checked in for today.`);
  expect((await request.post("/api/checkins", { data: { tracker: STRETCH_CODE }, headers: SHORTCUT_HEADERS })).status()).toBe(200);

  await page.goto("/");
  await expect(inButton(page, STRETCH)).toBeVisible();
  await expect(activeCard(page, "Stretch after work")).toContainText(`${STRETCH}: 1 of the last 7 days`);
  // The tallest Today: three trackers, all in, each with Undo.
  await expect(today(page).getByRole("button", { name: /^Undo/ })).toHaveCount(3);

  // A long label wraps inside its button, and Undo stays beside it.
  const tracker = await inButton(page, STRETCH).boundingBox();
  const undo = await undoButton(page, STRETCH).boundingBox();
  if (tracker === null || undo === null) throw new Error("not laid out");
  expect(undo.y).toBeLessThan(tracker.y + tracker.height);
  expect(undo.x).toBeGreaterThan(tracker.x);

  // ui.md principle 1: the check-ins, then each active node's title, on the first screen.
  await onFirstScreen(page, today(page));
  for (const title of ["Walk round the block", "Pray before breakfast", "Stretch after work"]) {
    await onFirstScreen(page, activeCard(page, title).getByRole("heading", { name: title }));
  }
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-151-three-trackers");
});

test("at the cap, the refusal, the check-ins and all but the last active title stay on the first screen", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(today(page).getByRole("button", { name: /^Undo/ })).toHaveCount(3);
  await page.getByRole("button", { name: "Start: Clear the hall table" }).click();
  await expect(page.getByRole("status")).toHaveText("You have 3 active. Finish or shelve one first.");
  // ui.md principle 1, as read in B-151: with a notice showing, the last card's title may need a scroll.
  await onFirstScreen(page, page.getByRole("status"));
  await onFirstScreen(page, today(page));
  for (const title of ["Walk round the block", "Stretch after work"]) {
    await onFirstScreen(page, activeCard(page, title).getByRole("heading", { name: title }));
  }
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-151-cap-notice");
});
