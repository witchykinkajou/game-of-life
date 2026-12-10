import { join } from "node:path";
import type { Page, TestInfo } from "@playwright/test";

// Report screenshots, only when REPORT_SHOTS names a folder. The gate never
// sets it, so a normal run never writes into docs/.
// Saves <name>-<width>-light.png and <name>-<width>-dark.png, the width being
// the page's (390 or 1280), whichever project the test runs in.
export async function reportShots(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  const dir = process.env["REPORT_SHOTS"];
  if (dir === undefined || dir === "") return;
  const width = page.viewportSize()?.width;
  const label = width === undefined ? testInfo.project.name : String(width);
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.screenshot({ path: join(dir, `${name}-${label}-${scheme}.png`), fullPage: true });
  }
  await page.emulateMedia({ colorScheme: null });
}
