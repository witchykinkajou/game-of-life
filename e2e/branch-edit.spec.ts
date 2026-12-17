import { expect, test } from "@playwright/test";
import { addBranch } from "./data";
import { noHorizontalScroll, onFirstScreen } from "./page";
import { reportShots } from "./shots";

// Editing a branch, deleting one, and backing out of a Finish.
test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ request }) => {
  await addBranch(request, "home", "Fix the fence", [
    { title: "Buy the pickets", finish: "Pickets in the garage", xp: "20" },
    { title: "Paint the fense", finish: "Every picket painted", xp: "40" },
  ]);
  await addBranch(request, "adventure", "Try a new trail", [{ title: "Hike a trail never walked", finish: "Walked it end to end" }]);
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

test("a typo in a level is fixed from the area page, the branch page and Edit branch", async ({ page }, testInfo) => {
  await page.goto("/areas/home");
  await page.getByRole("link", { name: "Fix the fence" }).click();
  await page.getByRole("link", { name: "Edit branch" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Edit branch" })).toBeVisible();
  const level2 = page.getByRole("group", { name: "Level 2" });
  await expect(level2.getByLabel("Title")).toHaveValue("Paint the fense");
  await level2.getByLabel("Title").fill("Paint the fence");
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "edit-branch-form");
  await page.getByRole("button", { name: "Save branch" }).click();

  await expect(page).toHaveURL(/\/branches\/\d+$/);
  await expect(page.getByRole("heading", { level: 2, name: "Paint the fence" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Paint the fense" })).toHaveCount(0);
});

test("Finish asks first, and Not yet leaves the level active", async ({ page }, testInfo) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Start: Buy the pickets" }).click();
  await page.getByRole("link", { name: "Finish: Buy the pickets" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Finish this level?" })).toBeVisible();
  await expect(page.getByText("Finishing gives +20 XP. It can't be undone: the level stays done. The next level opens.")).toBeVisible();
  await onFirstScreen(page, page.getByRole("link", { name: "Not yet" }));
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "finish-step");
  await page.getByRole("link", { name: "Not yet" }).click();

  await expect(page.getByRole("heading", { level: 1, name: /^Level \d+$/ })).toBeVisible();
  await expect(page.getByRole("region", { name: "Active" })).toContainText("Buy the pickets");
});

test("a started level keeps its XP on the edit form, and a branch with no done level can be deleted", async ({ page }, testInfo) => {
  await page.goto("/areas/home");
  await page.getByRole("link", { name: "Fix the fence" }).click();
  await page.getByRole("link", { name: "Edit branch" }).click();
  const level1 = page.getByRole("group", { name: "Level 1" });
  await expect(level1.getByText("Started, so its target and XP stay as they are.")).toBeVisible();
  await expect(level1.getByLabel("XP")).toHaveCount(0);
  await expect(level1.getByLabel("Remove this level")).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Level 2" }).getByLabel("Remove this level")).toBeVisible();

  await page.getByRole("link", { name: "Home" }).click();
  await page.goto("/areas/home");
  await page.getByRole("link", { name: "Fix the fence" }).click();
  await page.getByRole("link", { name: "Delete branch" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Delete branch?" })).toBeVisible();
  await expect(page.getByText("This deletes the branch and its 2 levels. It can't be undone. Your check-ins stay.")).toBeVisible();
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "delete-branch");
  await page.getByRole("button", { name: "Delete branch" }).click();

  await expect(page.getByRole("heading", { level: 1, name: /^Level \d+$/ })).toBeVisible();
  await expect(page.getByText("Buy the pickets")).toHaveCount(0);
  await page.goto("/areas/home");
  await expect(page.getByRole("link", { name: "Fix the fence" })).toHaveCount(0);
});

test("a branch with a finished level stays, and says why", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Start: Hike a trail never walked" }).click();
  await page.getByRole("link", { name: "Finish: Hike a trail never walked" }).click();
  await expect(page.getByText("It can't be undone: the level stays done.")).toBeVisible();
  await expect(page.getByText(/XP/)).toHaveCount(0);
  await page.getByRole("button", { name: "Finish: Hike a trail never walked" }).click();
  await expect(page.getByRole("status")).toHaveText("Finished: Hike a trail never walked.");

  await page.goto("/areas/adventure");
  await page.getByRole("link", { name: "Try a new trail" }).click();
  await page.getByRole("link", { name: "Delete branch" }).click();
  await expect(page.getByRole("status")).toHaveText("This branch has a finished level, so it stays. Finished levels never go away.");
  await expect(page.getByRole("button", { name: "Delete branch" })).toHaveCount(0);
});
