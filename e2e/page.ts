import { expect, type Locator, type Page } from "@playwright/test";

export async function noHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBe(0);
}

/** Fails unless the element is on screen without scrolling. Measures after the stylesheet has loaded. */
export async function onFirstScreen(page: Page, locator: Locator): Promise<void> {
  await page.waitForLoadState("load");
  const box = await locator.boundingBox();
  const viewport = page.viewportSize();
  if (box === null || viewport === null) throw new Error("not laid out");
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
}
