import { join } from "node:path";
import type { Page, TestInfo } from "@playwright/test";

// Report screenshots, only when REPORT_SHOTS names a folder. The gate never
// sets it, so a normal run never writes into docs/.
// Saves <name>-<project width>-light.png and <name>-<project width>-dark.png.
export async function reportShots(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  const dir = process.env["REPORT_SHOTS"];
  if (dir === undefined || dir === "") return;
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.screenshot({ path: join(dir, `${name}-${testInfo.project.name}-${scheme}.png`), fullPage: true });
  }
  await page.emulateMedia({ colorScheme: null });
}
