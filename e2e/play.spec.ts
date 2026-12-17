import { expect, test, type Page } from "@playwright/test";
import { addBranch } from "./data";
import { noHorizontalScroll, onFirstScreen } from "./page";
import { reportShots } from "./shots";

// One story, in order: each test picks up the state the last one left.
test.describe.configure({ mode: "serial" });

const active = (page: Page) => page.getByRole("region", { name: "Active" });
const available = (page: Page) => page.getByRole("region", { name: "Available" });
const activeCard = (page: Page, title: string) => active(page).getByRole("listitem").filter({ hasText: title });

async function tap(page: Page, action: "Start" | "Finish" | "Shelve", title: string): Promise<void> {
  if (action !== "Finish") {
    await page.getByRole("button", { name: `${action}: ${title}` }).click();
    return;
  }
  // Finish asks first, on its own step, with Finish on the first screen.
  await page.getByRole("link", { name: `Finish: ${title}` }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Finish this level?" })).toBeVisible();
  const confirm = page.getByRole("button", { name: `Finish: ${title}` });
  await onFirstScreen(page, confirm);
  await confirm.click();
}

const LONG =
  "Sweep the porch, wipe down the railings and the front door, water the two planters by the steps, and put the boots back on the rack before dinner";

test.beforeAll(async ({ request }) => {
  await addBranch(request, "physical-health", "Move more", [
    { title: "Walk after lunch", finish: "Walked after lunch, 3 of the last 7 days", tracker: "Walked after lunch", count: "3", kind: "rolling", window: "7", xp: "20" },
    { title: "Jog a mile", finish: "Jogged a mile without stopping", xp: "40" },
  ]);
  await addBranch(request, "work", "Clear the inbox", [
    { title: "Inbox to zero once", finish: "The inbox is empty at the end of a day", xp: "150" },
    { title: "Inbox to zero on Fridays", finish: "Empty every Friday for a month", xp: "40" },
  ]);
  await addBranch(request, "relationships", "Keep in touch", [
    { title: "Call a friend", finish: "Called a friend four times", tracker: "Called a friend", count: "4", kind: "total" },
    { title: "Host a dinner", finish: "Had friends over for dinner" },
  ]);
  await addBranch(request, "money", "Know the numbers", [
    { title: "Check the balance weekly", finish: "Checked it every week for a month", xp: "40" },
  ]);
});

test.afterAll(async ({ browser }, testInfo) => {
  // Runs even when a test failed, so no spec after this one starts at the cap.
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

test("starting a node moves it to Active with its progress", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(active(page)).toHaveCount(0);
  await tap(page, "Start", "Walk after lunch");
  await expect(page).toHaveURL(/\/$/);
  const card = activeCard(page, "Walk after lunch");
  await expect(card).toContainText("Physical health");
  await expect(card).toContainText("Walked after lunch: 0 of the last 7 days");
  await expect(card).toContainText("+20 XP");
  await expect(available(page)).not.toContainText("Walk after lunch");
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-150-one-active");
});

test("at 3 active, a fourth start is refused with a message and nothing changes", async ({ page }, testInfo) => {
  await page.goto("/");
  await tap(page, "Start", "Call a friend");
  await tap(page, "Start", "Inbox to zero once");
  await expect(active(page).getByRole("listitem")).toHaveCount(3);

  await tap(page, "Start", "Check the balance weekly");
  await expect(page.getByRole("status")).toHaveText("You have 3 active. Finish or shelve one first.");
  await expect(active(page).getByRole("listitem")).toHaveCount(3);
  await expect(available(page)).toContainText("Check the balance weekly");
  // ui.md principle 1: the active nodes show without scrolling at 390px.
  // ui.md principle 1, as read in B-151: today's check-ins, then each active node's title.
  await onFirstScreen(page, page.getByRole("region", { name: "Today" }));
  for (const title of ["Walk after lunch", "Call a friend", "Inbox to zero once"]) {
    await onFirstScreen(page, activeCard(page, title).getByRole("heading", { name: title }));
  }
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-150-cap");
});

test("an effort node says its progress in words, with no XP", async ({ page }, testInfo) => {
  await page.goto("/");
  const card = activeCard(page, "Call a friend");
  await expect(card).toContainText("Relationships");
  await expect(card).toContainText("Called a friend: 0 of 4");
  await expect(card).not.toContainText("XP");
  await expect(card.locator("progress, meter, [role=progressbar]")).toHaveCount(0);
  await expect(activeCard(page, "Inbox to zero once")).toContainText("Started today");
  await reportShots(page, testInfo, "B-150-three-active");
});

test("finishing a full-game node shows one line with its XP and raises the level", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Level 1" })).toBeVisible();
  await tap(page, "Finish", "Inbox to zero once");
  await expect(page.getByRole("status")).toHaveText("Finished: Inbox to zero once. +150 XP");
  await expect(page.getByRole("heading", { level: 1, name: "Level 2" })).toBeVisible();
  await expect(page.getByText("150 of 300 XP to level 3")).toBeVisible();
  await expect(active(page)).not.toContainText("Inbox to zero once");
  // ui.md principle 2: the next node to choose from, on the first screen.
  await onFirstScreen(page, page.getByRole("button", { name: "Start: Inbox to zero on Fridays" }));
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-150-finished-full");
});

test("finishing an effort node says so with no XP", async ({ page }, testInfo) => {
  await page.goto("/");
  await tap(page, "Finish", "Call a friend");
  await expect(page.getByRole("status")).toHaveText("Finished: Call a friend.");
  await expect(page.getByRole("heading", { level: 1, name: "Level 2" })).toBeVisible();
  await expect(page.getByText("150 of 300 XP to level 3")).toBeVisible();
  await onFirstScreen(page, page.getByRole("button", { name: "Start: Host a dinner" }));
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-150-finished-effort");
});

test("a shelved node waits under Available and can start again", async ({ page }, testInfo) => {
  await page.goto("/");
  await tap(page, "Shelve", "Walk after lunch");
  await expect(active(page)).toHaveCount(0);
  const item = available(page).getByRole("listitem").filter({ hasText: "Walk after lunch" });
  await expect(item).toContainText("Shelved");
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-150-shelved");
  await tap(page, "Start", "Walk after lunch");
  await expect(activeCard(page, "Walk after lunch")).toContainText("Walked after lunch: 0 of the last 7 days");
});

test("long titles wrap on the home screen", async ({ page, request }, testInfo) => {
  await addBranch(request, "home", "A branch name long enough to wrap onto a second line on a phone", [{ title: LONG, finish: "Done for two weeks", xp: "40" }]);
  await page.goto("/");
  await expect(available(page)).toContainText(LONG);
  await noHorizontalScroll(page);
  await tap(page, "Start", LONG);
  await expect(activeCard(page, LONG)).toBeVisible();
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-150-long-titles");
});
