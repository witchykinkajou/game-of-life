import { join } from "node:path";
import type { Page, TestInfo } from "@playwright/test";

// Report screenshots, only when REPORT_SHOTS names a folder. The gate never
// sets it, so a normal run never writes into docs/.
// Saves <name>-<width>-light.png and <name>-<width>-dark.png.
export async function reportShots(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  const dir = process.env["REPORT_SHOTS"];
  if (dir === undefined || dir === "") return;
  // The width, not the project name: the first-run projects run at the same widths.
  const width = String(page.viewportSize()?.width ?? testInfo.project.name);
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.screenshot({ path: join(dir, `${name}-${width}-${scheme}.png`), fullPage: true });
  }
  await page.emulateMedia({ colorScheme: null });
}
