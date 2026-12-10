import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { E2E_STATE, widths } from "./env";
import { reportShots } from "./shots";

// The tree view (B-152). A *.first.spec.ts file runs in the "first" project,
// before every other spec, on the freshly migrated database: so the empty tree
// really is empty. Its example branches are loaded from e2e/fixtures/tree.sql
// (no route changes a level's state yet) and removed again afterwards, so the
// specs that run later never see them.

test.describe.configure({ mode: "serial" });

// Local only: the e2e server's own D1 state, never --remote. Returns what wrangler printed.
function wrangler(...args: string[]): string {
  return execFileSync("wrangler", ["d1", "execute", "DB", "--local", "--persist-to", E2E_STATE, "--yes", ...args], {
    encoding: "utf8",
    stdio: "pipe",
    env: { ...process.env, WRANGLER_SEND_METRICS: "false" },
  });
}

async function noHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBe(0);
}

// Every tap target on the page that matches, at least 44px tall and wide (ui.md principle 5).
async function thumbSized(page: Page, selector: string): Promise<void> {
  const boxes = await page.locator(selector).evaluateAll((nodes) =>
    nodes.map((node) => {
      const rect = node.getBoundingClientRect();
      return { height: rect.height, width: rect.width };
    }),
  );
  expect(boxes.length).toBeGreaterThan(0);
  for (const box of boxes) {
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
  }
}

const areaCount = 12;
const longBranch =
  "Clear out the garage, the shed and the attic before spring, one weekend at a time, and give away what we no longer use";
const longLevel = "Empty one shelf in the garage and sort everything on it into keep, give away and throw out";

for (const [width, use] of Object.entries(widths)) {
  test.describe(`${width}px, before anything is added`, () => {
    test.use(use);

    test("the tree lists all twelve areas, each with the empty line", async ({ page }, testInfo) => {
      await page.goto("/tree");
      await expect(page.getByRole("heading", { level: 1, name: "Tree" })).toBeVisible();
      for (const heading of ["Full game", "Effort only", "Not decided yet"]) {
        await expect(page.getByRole("region", { name: heading })).toBeVisible();
      }
      await expect(page.getByText("No branches yet.")).toHaveCount(areaCount);
      await expect(page.getByRole("link", { name: "Add one" })).toHaveCount(areaCount);
      await noHorizontalScroll(page);
      await thumbSized(page, "a.tree-area, a.add-one, a.home-link");
      await reportShots(page, testInfo, "B-152-tree-empty");
    });

    test("an empty area page says so and offers Add a branch", async ({ page }, testInfo) => {
      await page.goto("/areas/work");
      await expect(page.getByRole("heading", { level: 1, name: "Work" })).toBeVisible();
      await expect(page.getByText("No branches yet.")).toBeVisible();
      await page.getByRole("link", { name: "Add a branch" }).click();
      await expect(page.getByRole("heading", { level: 1, name: "Add a branch" })).toBeVisible();
      await expect(page.getByText("Work", { exact: true })).toBeVisible();
      await page.goto("/areas/work");
      await reportShots(page, testInfo, "B-152-area-empty");
    });
  });
}

test.describe("with the example branches", () => {
  test.beforeAll(() => {
    wrangler("--file", "e2e/fixtures/tree.sql");
  });
  // The specs that run next must never see the examples.
  test.afterAll(() => {
    wrangler("--file", "e2e/fixtures/tree-cleanup.sql");
    const left = wrangler("--json", "--command", "SELECT count(*) AS n FROM branches WHERE created_at = '2000-01-01T00:00:00.000Z'");
    expect(left).toMatch(/"n":\s*0\b/);
  });

  for (const [width, use] of Object.entries(widths)) {
    test.describe(`${width}px`, () => {
      test.use(use);

      test("Tree on the home screen opens the tree, and an area opens its page", async ({ page }, testInfo) => {
        await page.goto("/");
        await thumbSized(page, "a.top-link");
        await noHorizontalScroll(page);
        await reportShots(page, testInfo, "B-152-home");
        await page.getByRole("link", { name: "Tree" }).click();
        await expect(page).toHaveURL(/\/tree$/);
        await page.getByRole("link", { name: "Physical health" }).click();
        await expect(page).toHaveURL(/\/areas\/physical-health$/);
        await expect(page.getByRole("heading", { level: 1, name: "Physical health" })).toBeVisible();
        await page.getByRole("link", { name: "Tree" }).click();
        await expect(page).toHaveURL(/\/tree$/);
        // The area called Home is a link too: take the one in the top bar.
        await page.getByRole("navigation").getByRole("link", { name: "Home" }).click();
        await expect(page.getByRole("heading", { level: 1, name: "Game of Life" })).toBeVisible();
      });

      test("the tree gives each area its branch count and names its active nodes", async ({ page }, testInfo) => {
        await page.goto("/tree");
        const item = (name: string) => page.getByRole("listitem").filter({ has: page.getByRole("link", { name, exact: true }) });
        await expect(item("Physical health")).toContainText("3 branches");
        await expect(item("Physical health")).toContainText("Active: Run a mile");
        await expect(item("Faith and spirituality")).toContainText("1 branch");
        await expect(item("Faith and spirituality")).toContainText("Active: Ten quiet minutes");
        await expect(item("Home")).toContainText(`Active: ${longLevel}`);
        await expect(item("Hobbies")).toContainText("1 branch");
        await expect(item("Hobbies")).not.toContainText("Active:");
        await expect(item("Work")).toContainText("No branches yet.");
        await expect(page.getByText("No branches yet.")).toHaveCount(areaCount - 4);
        await expect(page.getByRole("region", { name: "Effort only" })).not.toContainText("XP");
        await expect(page.getByRole("region", { name: "Not decided yet" })).not.toContainText("XP");
        await noHorizontalScroll(page);
        await thumbSized(page, "a.tree-area, a.add-one");
        await reportShots(page, testInfo, "B-152-tree");
      });

      test("a full-game area shows a 4-level branch in mixed states, with XP", async ({ page }, testInfo) => {
        await page.goto("/areas/physical-health");
        await expect(page.getByText("Full game", { exact: true })).toBeVisible();
        const run = page.getByRole("region", { name: "Run a 5K" });
        await expect(run).toContainText("Goal: Run a 5K without stopping");
        await expect(run).toContainText("Reward: New running shoes");
        await expect(run).toContainText("Deadline: March 31, 2027");
        const levels = run.getByRole("listitem");
        await expect(levels).toHaveCount(4);
        await expect(levels.locator(".state")).toHaveText(["Done", "Active", "Locked", "Locked"]);
        await expect(levels.getByRole("heading", { level: 3 })).toHaveText(["Walk 20 minutes", "Run a mile", "Run 3K", "Run a 5K"]);
        await expect(levels.nth(0)).toContainText("Target: Walked 20 minutes, 3 of the last 7 days");
        await expect(levels.nth(0)).toContainText("+20 XP");
        await expect(levels.nth(3)).toContainText("+150 XP");
        await expect(page.getByRole("region", { name: "Stretch" }).locator(".state")).toHaveText(["Done", "Shelved", "Locked"]);
        await expect(page.getByRole("region", { name: "Eat more vegetables" }).locator(".state")).toHaveText(["Available", "Locked"]);
        await expect(page.getByRole("link", { name: "Add a branch" })).toBeVisible();
        await noHorizontalScroll(page);
        await thumbSized(page, "a.button, a.home-link, a.top-link");
        await reportShots(page, testInfo, "B-152-area-full");
      });

      test("an effort area says effort in words and shows no XP", async ({ page }, testInfo) => {
        await page.goto("/areas/faith-and-spirituality");
        await expect(page.getByText("Effort only. Levels here count what you put in.")).toBeVisible();
        const quiet = page.getByRole("region", { name: "Ten quiet minutes" });
        await expect(quiet.locator(".state")).toHaveText(["Active", "Locked"]);
        await expect(quiet).toContainText("Target: Sat quietly, 5 of the last 7 days");
        await expect(page.locator("main")).not.toContainText("XP");
        await expect(page.locator("progress, meter, [role=progressbar]")).toHaveCount(0);
        await noHorizontalScroll(page);
        await reportShots(page, testInfo, "B-152-area-effort");

        await page.goto("/areas/hobbies");
        await expect(page.getByText("Not decided yet. For now, levels here count what you put in.")).toBeVisible();
        await expect(page.locator("main")).not.toContainText("XP");
      });

      test("a long branch name and level title wrap", async ({ page }, testInfo) => {
        await page.goto("/areas/home");
        await expect(page.getByRole("heading", { level: 2, name: longBranch })).toBeVisible();
        await expect(page.getByRole("heading", { level: 3, name: longLevel })).toBeVisible();
        await noHorizontalScroll(page);
        await reportShots(page, testInfo, "B-152-long-name");
      });
    });
  }
});
