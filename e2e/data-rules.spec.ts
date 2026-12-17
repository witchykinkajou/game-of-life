import { expect, test, type Page } from "@playwright/test";
import { addBranch } from "./data";
import { noHorizontalScroll } from "./page";
import { reportShots } from "./shots";

// The Data rules page (B-164). One story, in order: the empty list, three
// rules added through the form, a refused add, and a delete. Nothing pulls
// data yet, so no event is ever matched here. Tracker labels are this spec's own.
test.describe.configure({ mode: "serial" });

const GYM = "Went to the weights room";
const RAN = "Went for a jog outside";
const SWIM = "Swam some lengths";

// Every tap target on the page that matches, at least 44px tall and wide (ui.md principle 5).
async function thumbSized(page: Page, selector: string): Promise<void> {
  const boxes = await page.locator(selector).evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect()));
  expect(boxes.length).toBeGreaterThan(0);
  for (const box of boxes) {
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
  }
}

async function addRule(page: Page, source: "Calendar event" | "Strava workout", match: string, minutes: string, tracker: string): Promise<void> {
  await page.getByLabel("Comes from").selectOption({ label: source });
  await page.getByLabel("Look for").fill(match);
  await page.getByLabel("At least this many minutes (optional)").fill(minutes);
  await page.getByLabel("Checks in").selectOption({ label: tracker });
  await page.getByRole("button", { name: "Add rule" }).click();
  await expect(page).toHaveURL(/\/data-rules$/);
}

const rules = (page: Page) => page.getByRole("region", { name: "Rules" }).getByRole("listitem");

test.beforeAll(async ({ request }) => {
  await addBranch(request, "physical-health", "Move more each week", [
    { title: "Lift weights", finish: "Lifted weights, 2 of the last 7 days", tracker: GYM, count: "2", kind: "rolling", window: "7", xp: "20" },
    { title: "Jog a little", finish: "Jogged, 3 of the last 7 days", tracker: RAN, count: "3", kind: "rolling", window: "7", xp: "40" },
    { title: "Swim a little", finish: "Swam, 4 times", tracker: SWIM, count: "4", kind: "total", xp: "40" },
  ]);
});

test("Data rules opens from the Tree page, with no rules yet", async ({ page }, testInfo) => {
  await page.goto("/tree");
  await page.getByRole("link", { name: "Data rules" }).click();
  await expect(page).toHaveURL(/\/data-rules$/);
  await expect(page.getByRole("heading", { level: 1, name: "Data rules" })).toBeVisible();
  await expect(page.getByText("No rules yet.")).toBeVisible();
  await expect(page.getByLabel("Checks in").locator("option", { hasText: GYM })).toHaveCount(1);
  await noHorizontalScroll(page);
  await thumbSized(page, "a.home-link, a.top-link, button.button, select, input");
  await reportShots(page, testInfo, "B-164-empty");
});

test("three rules, each in words with the tracker it checks in", async ({ page }, testInfo) => {
  await page.goto("/data-rules");
  await addRule(page, "Calendar event", "Gym", "30", GYM);
  await addRule(page, "Strava workout", "Run", "", RAN);
  await addRule(page, "Calendar event", "Pool session at the community centre with the early lane swim group", "", SWIM);
  await expect(rules(page)).toHaveCount(3);
  await expect(rules(page).nth(0)).toContainText('Calendar: an event with "Gym" in its title, 30 minutes or longer');
  await expect(rules(page).nth(0)).toContainText(`Checks in: ${GYM}`);
  await expect(rules(page).nth(1)).toContainText('Strava: a workout of type "Run"');
  await expect(rules(page).nth(1)).toContainText(`Checks in: ${RAN}`);
  await expect(rules(page).nth(2)).toContainText(`Checks in: ${SWIM}`);
  await expect(page.getByText("No rules yet.")).toHaveCount(0);
  // The words Rob typed never sit in a URL (privacy.md § Access).
  expect(page.url()).not.toContain("Gym");
  await noHorizontalScroll(page);
  await thumbSized(page, "li button.button");
  await reportShots(page, testInfo, "B-164-three-rules");
});

test("an add with no words and no tracker says so next to each field, and keeps the rest", async ({ page }, testInfo) => {
  await page.goto("/data-rules");
  await page.getByLabel("Comes from").selectOption({ label: "Strava workout" });
  await page.getByLabel("At least this many minutes (optional)").fill("ten");
  await page.getByRole("button", { name: "Add rule" }).click();
  await expect(page.getByRole("alert")).toHaveText("Check the fields marked below.");
  await expect(page.getByText("Write the words to look for, or the workout type.")).toBeVisible();
  await expect(page.getByText("Minutes is a whole number, 1 or more. Or leave it blank.")).toBeVisible();
  await expect(page.getByText("Pick a tracker from the list.")).toBeVisible();
  await expect(page.getByLabel("Comes from")).toHaveValue("strava");
  await expect(page.getByLabel("At least this many minutes (optional)")).toHaveValue("ten");
  await expect(rules(page)).toHaveCount(3);
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-164-add-error");
  await page.getByRole("link", { name: "Check the fields marked below." }).click();
  await expect(page.getByLabel("Look for")).toBeFocused();
});

test("Delete takes one rule away and keeps the others", async ({ page }) => {
  await page.goto("/data-rules");
  await page.getByRole("button", { name: 'Delete: Strava: a workout of type "Run"' }).click();
  await expect(page).toHaveURL(/\/data-rules$/);
  await expect(rules(page)).toHaveCount(2);
  await expect(page.getByText('Strava: a workout of type "Run"')).toHaveCount(0);
  // Leave nothing behind for later specs.
  for (let left = 2; left > 0; left -= 1) {
    await rules(page).first().getByRole("button", { name: /^Delete:/ }).click();
    await expect(rules(page)).toHaveCount(left - 1);
  }
  await expect(page.getByText("No rules yet.")).toBeVisible();
});
