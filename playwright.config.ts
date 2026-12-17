import { defineConfig } from "@playwright/test";
import { E2E_SECRETS, SIGNED_IN_STATE } from "./e2e/secrets";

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
  [
    `wrangler dev --port ${String(port)} --ip 127.0.0.1 --persist-to ${state} --show-interactive-dev-session=false`,
    // Made-up secrets (e2e/secrets.ts). --var wins over any .dev.vars on the Mac.
    ...Object.entries(E2E_SECRETS).map(([name, value]) => `--var '${name}:${value}'`),
  ].join(" "),
].join(" && ");

// 390 x 797: an iPhone screen less the status bar, which sits above the page in
// the home-screen app (ui.md principle 1).
const phone = { viewport: { width: 390, height: 797 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const desktop = { viewport: { width: 1280, height: 800 } };
const firstRun = /\.first\.spec\.ts$/;
const signIn = /sign-in\.setup\.ts$/;
const signedIn = { storageState: SIGNED_IN_STATE };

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
  // At each width: sign in once and save the cookie, then *.first.spec.ts (they
  // need a database with no branches), then the rest. sign-in.spec.ts opts out
  // of the saved cookie to test signing in.
  projects: [
    { name: "390-sign-in", testMatch: signIn, use: phone },
    { name: "390-first-run", testMatch: firstRun, dependencies: ["390-sign-in"], use: { ...phone, ...signedIn } },
    { name: "390", testIgnore: [firstRun, signIn], dependencies: ["390-first-run"], use: { ...phone, ...signedIn } },
    { name: "1280-sign-in", testMatch: signIn, use: desktop },
    { name: "1280-first-run", testMatch: firstRun, dependencies: ["1280-sign-in"], use: { ...desktop, ...signedIn } },
    { name: "1280", testIgnore: [firstRun, signIn], dependencies: ["1280-first-run"], use: { ...desktop, ...signedIn } },
  ],
  webServer: {
    command: server,
    url: `http://127.0.0.1:${String(port)}/manifest.webmanifest`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { WRANGLER_SEND_METRICS: "false", CI: "true" },
  },
});
