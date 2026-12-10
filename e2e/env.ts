// Shared by playwright.config.ts and the specs.

/** The e2e server's own local D1 state, wiped and migrated on every run. */
export const E2E_STATE = ".wrangler/e2e";

/** The e2e server's port: E2E_PORT, or 8799. Two worktrees running the gate at once each set their own. */
export function e2ePort(value: string | undefined): number {
  if (value === undefined || value === "") return 8799;
  const port = /^\d+$/.test(value) ? Number(value) : NaN;
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new RangeError(`E2E_PORT must be a port number from 1024 to 65535: ${value}`);
  }
  return port;
}

/** The two widths every screen is checked at: the iPhone, and a desktop window. */
export const widths = {
  "390": { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  "1280": { viewport: { width: 1280, height: 800 } },
} as const;
