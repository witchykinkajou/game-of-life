import { expect, test } from "@playwright/test";
import { reportShots } from "./shots";

const groups = [
  { heading: "Full game", areas: ["Work", "Money", "Home", "Physical health"] },
  {
    heading: "Effort only",
    areas: ["Faith and spirituality", "Marriage", "Children", "Relationships", "Service and giving", "Adventure"],
  },
  { heading: "Not decided yet", areas: ["Hobbies", "Mental and emotional health"] },
] as const;

test("home lists the twelve areas under their three headings", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Game of Life" })).toBeVisible();
  for (const group of groups) {
    const section = page.getByRole("region", { name: group.heading });
    await expect(section.getByRole("heading", { name: group.heading })).toBeVisible();
    await expect(section.getByRole("listitem")).toHaveText([...group.areas]);
  }
  await reportShots(page, testInfo, "B-147-home");
});

test("home has no horizontal scroll", async ({ page }) => {
  await page.goto("/");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test("home can be added to the home screen", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", "/apple-touch-icon.png");

  const manifest = await request.get("/manifest.webmanifest");
  expect(manifest.ok()).toBe(true);
  const body: unknown = await manifest.json();
  expect(body).toMatchObject({ display: "standalone", start_url: "/" });

  const icon = await request.get("/apple-touch-icon.png");
  expect(icon.ok()).toBe(true);
  expect(icon.headers()["content-type"]).toBe("image/png");
  const signature = [...(await icon.body()).subarray(0, 8)];
  expect(signature).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
});
