import { expect, test } from "@playwright/test";
import { noHorizontalScroll } from "./page";
import { reportShots } from "./shots";

// B-157: goal to branch. The e2e server's game master is src/gm/fake.ts
// (GAME_MASTER=fake in e2e/secrets.ts), so nothing here calls Claude.

const NO_ANSWER = "The game master didn't answer. Try again, or add the branch by hand.";

test("an area page opens the goal page: the goal and three questions", async ({ page }, testInfo) => {
  await page.goto("/areas/physical-health");
  await page.getByRole("link", { name: "Draft a branch from a goal" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Draft a branch from a goal" })).toBeVisible();
  await expect(page.getByLabel("Goal", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Where are you now? (optional)")).toBeVisible();
  await expect(page.getByLabel("Deadline (optional)")).toBeVisible();
  await expect(page.getByLabel("What's gotten in the way before? (optional)")).toBeVisible();
  await expect(page.getByRole("link", { name: "Add the branch by hand" })).toHaveAttribute("href", "/areas/physical-health/branches/new");
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-157-goal-page");
});

test("while the game master drafts, the button says Drafting... and a second tap posts nothing", async ({ page }, testInfo) => {
  let posts = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/areas/physical-health/goals")) posts += 1;
  });
  await page.goto("/areas/physical-health/goals/new");
  await page.getByLabel("Goal", { exact: true }).fill("Swim across the lake");
  // Hold the page still after drafting.js has run, as it looks while the call is out.
  await page.locator("form[data-drafting]").evaluate((form) => {
    form.addEventListener("submit", (event) => {
      if (form.getAttribute("data-held") === null) event.preventDefault();
    });
  });
  await page.getByRole("button", { name: "Draft the branch" }).click();
  const button = page.getByRole("button", { name: "Drafting..." });
  await expect(button).toBeVisible();
  await expect(button).toBeDisabled();
  await reportShots(page, testInfo, "B-157-drafting");

  // A second submit, as Enter in a field would send it: drafting.js stops it.
  await page.locator("form[data-drafting]").evaluate((form) => {
    form.setAttribute("data-held", "no");
    if (form instanceof HTMLFormElement) form.requestSubmit();
  });
  await page.waitForLoadState("networkidle");
  expect(posts).toBe(0);
  await expect(button).toBeVisible();
});

test("a full-game area: the draft fills the add-branch form, with XP, and saves after an edit", async ({ page }, testInfo) => {
  await page.goto("/areas/physical-health/goals/new");
  await page.getByLabel("Goal", { exact: true }).fill("Paddle across the bay");
  await page.getByLabel("Where are you now? (optional)").fill("I paddle once a month");
  await page.getByRole("button", { name: "Draft the branch" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Add a branch" })).toBeVisible();
  await expect(page.getByText("Nothing is saved until you do.")).toBeVisible();
  await expect(page.getByText("Level 1: Walk three times a week")).toBeVisible();
  await expect(page.getByLabel("Branch name")).toHaveValue("Paddle across the bay");
  const level1 = page.getByRole("group", { name: "Level 1" });
  await expect(level1.getByLabel("Title")).toHaveValue("Brisk walk after dinner");
  await expect(level1.getByLabel("XP")).toHaveValue("20");
  await expect(page.getByRole("group", { name: /^Level \d$/ })).toHaveCount(3);
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-157-draft-full");

  await level1.getByLabel("Title").fill("Brisk walk before the paddle");
  await page.getByRole("button", { name: "Save branch" }).click();
  await expect(page).toHaveURL(/\/branches\/\d+$/);
  await expect(page.getByRole("heading", { level: 1, name: "Paddle across the bay" })).toBeVisible();
  const levels = page.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 2 }) });
  await expect(levels.nth(0)).toContainText("Brisk walk before the paddle");
  await expect(levels.nth(0)).toContainText("Available");
});

test("an effort area: the draft has no XP fields", async ({ page }, testInfo) => {
  await page.goto("/areas/faith-and-spirituality/goals/new");
  await page.getByLabel("Goal", { exact: true }).fill("Join a small group");
  await page.getByRole("button", { name: "Draft the branch" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "The game master's draft" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Level 1" }).getByLabel("Title")).toHaveValue("Quiet reading in the morning");
  await expect(page.getByLabel("XP")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("XP");
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-157-draft-effort");
});

test("a vague goal gets the sharpening question and a field to answer it", async ({ page }, testInfo) => {
  await page.goto("/areas/physical-health/goals/new");
  await page.getByLabel("Goal", { exact: true }).fill("Be healthier");
  await page.getByRole("button", { name: "Draft the branch" }).click();
  await expect(page.getByText("What would being healthier look like by spring?")).toBeVisible();
  await expect(page.getByLabel("Your answer")).toBeVisible();
  await expect(page.getByLabel("Goal", { exact: true })).toHaveValue("Be healthier");
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-157-sharpen");

  await page.getByLabel("Your answer").fill("Walking to the lake and back");
  await page.getByRole("button", { name: "Draft the branch" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "The game master's draft" })).toBeVisible();
});

test("when the game master doesn't answer: one sentence and the hand form one tap away", async ({ page }, testInfo) => {
  await page.goto("/areas/physical-health/goals/new");
  await page.getByLabel("Goal", { exact: true }).fill("Get no answer");
  await page.getByRole("button", { name: "Draft the branch" }).click();
  await expect(page.getByRole("alert")).toContainText(NO_ANSWER);
  await expect(page.getByLabel("Goal", { exact: true })).toHaveValue("Get no answer");
  await expect(page.getByRole("button", { name: "Draft the branch" })).toBeEnabled();
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-157-error");
  await page.getByRole("alert").getByRole("link", { name: "Add the branch by hand" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Add a branch" })).toBeVisible();
});
