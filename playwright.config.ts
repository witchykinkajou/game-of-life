import { defineConfig } from "@playwright/test";
import { E2E_STATE, e2ePort, widths } from "./e2e/env";

const port = e2ePort(process.env["E2E_PORT"]);

// Its own wrangler dev on its own port and its own local D1 state, wiped and
// migrated on every run, so Rob's `pnpm dev` data and port 8787 are never touched.
const server = [
  `node -e "require('node:fs').rmSync('${E2E_STATE}', { recursive: true, force: true })"`,
  `wrangler d1 migrations apply DB --local --persist-to ${E2E_STATE}`,
  `wrangler dev --port ${String(port)} --ip 127.0.0.1 --persist-to ${E2E_STATE} --show-interactive-dev-session=false`,
].join(" && ");

// A *.first.spec.ts file runs before every other spec, on the freshly migrated
// database, and sets each width itself. It leaves the database as it found it.
const first = /\.first\.spec\.ts$/;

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
    { name: "first", testMatch: first },
    { name: "390", testIgnore: first, dependencies: ["first"], use: widths["390"] },
    { name: "1280", testIgnore: first, dependencies: ["first"], use: widths["1280"] },
  ],
  webServer: {
    command: server,
    url: `http://127.0.0.1:${String(port)}/manifest.webmanifest`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { WRANGLER_SEND_METRICS: "false", CI: "true" },
  },
});
