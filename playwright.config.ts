import { defineConfig } from "@playwright/test";

const port = 8799;
const state = ".wrangler/e2e";

// Its own wrangler dev on its own port and its own local D1 state, wiped and
// migrated on every run, so Rob's `pnpm dev` data and port 8787 are never touched.
// `pnpm e2e` runs each width as its own run, so each width starts from an empty
// database: the 3-active cap and the XP total are global, and a second width
// would otherwise start from the first one's game.
const server = [
  `node -e "require('node:fs').rmSync('${state}', { recursive: true, force: true })"`,
  `wrangler d1 migrations apply DB --local --persist-to ${state}`,
  `wrangler dev --port ${String(port)} --ip 127.0.0.1 --persist-to ${state} --show-interactive-dev-session=false`,
].join(" && ");

// 390 x 797: an iPhone screen less the status bar, which sits above the page in
// the home-screen app (ui.md principle 1).
const phone = { viewport: { width: 390, height: 797 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const desktop = { viewport: { width: 1280, height: 800 } };
const firstRun = /\.first\.spec\.ts$/;

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: true,
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: `http://127.0.0.1:${String(port)}`,
    browserName: "chromium",
  },
  // *.first.spec.ts need a database with no branches, so they run first at each width.
  projects: [
    { name: "390-first-run", testMatch: firstRun, use: phone },
    { name: "390", testIgnore: firstRun, dependencies: ["390-first-run"], use: phone },
    { name: "1280-first-run", testMatch: firstRun, use: desktop },
    { name: "1280", testIgnore: firstRun, dependencies: ["1280-first-run"], use: desktop },
  ],
  webServer: {
    command: server,
    url: `http://127.0.0.1:${String(port)}/manifest.webmanifest`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { WRANGLER_SEND_METRICS: "false", CI: "true" },
  },
});
