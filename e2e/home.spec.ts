import { expect, test } from "@playwright/test";
import { noHorizontalScroll } from "./page";
import { reportShots } from "./shots";

const groups = [
  { heading: "Full game", areas: ["Work", "Money", "Home", "Physical health"] },
  {
    heading: "Effort only",
    areas: ["Faith and spirituality", "Marriage", "Children", "Relationships", "Service and giving", "Adventure"],
  },
  { heading: "Not decided yet", areas: ["Hobbies", "Mental and emotional health"] },
] as const;

test("All areas lists the twelve areas under their three headings", async ({ page }, testInfo) => {
  await page.goto("/");
  await page.getByRole("link", { name: "All areas" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "All areas" })).toBeVisible();
  for (const group of groups) {
    const section = page.getByRole("region", { name: group.heading });
    await expect(section.getByRole("heading", { name: group.heading })).toBeVisible();
    // Each area's own link; its branches, if any, are listed under it.
    await expect(section.locator(".areas > li > a")).toHaveText([...group.areas]);
  }
  await noHorizontalScroll(page);
  await reportShots(page, testInfo, "B-150-all-areas");

  // The nav's Home link, not the Home area.
  await page.getByRole("navigation").getByRole("link", { name: "Home" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /^Level \d+$/ })).toBeVisible();
});

test("home has no horizontal scroll", async ({ page }) => {
  await page.goto("/");
  await noHorizontalScroll(page);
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
