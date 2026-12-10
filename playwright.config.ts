import { defineConfig } from "@playwright/test";

const port = 8799;
const state = ".wrangler/e2e";

// Its own wrangler dev on its own port and its own local D1 state, wiped and
// migrated on every run, so Rob's `pnpm dev` data and port 8787 are never touched.
const server = [
  `node -e "require('node:fs').rmSync('${state}', { recursive: true, force: true })"`,
  `wrangler d1 migrations apply DB --local --persist-to ${state}`,
  `wrangler dev --port ${String(port)} --ip 127.0.0.1 --persist-to ${state} --show-interactive-dev-session=false`,
].join(" && ");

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
  projects: [
    {
      name: "390",
      use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
    },
    {
      name: "1280",
      use: { viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    command: server,
    url: `http://127.0.0.1:${String(port)}/manifest.webmanifest`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { WRANGLER_SEND_METRICS: "false", CI: "true" },
  },
});
