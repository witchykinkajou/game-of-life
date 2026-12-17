// Made-up secrets for the e2e server only: playwright.config.ts hands them to
// its wrangler dev with --var, which wins over any .dev.vars. Never real ones.
export const E2E_SECRETS = {
  APP_PASSPHRASE: "plain made up words for e2e",
  SHORTCUT_TOKEN: "made-up-e2e-shortcut-token",
  SESSION_SECRET: "made-up-e2e-session-secret-0000",
  ANTHROPIC_API_KEY: "made-up-e2e-anthropic-key",
  // Not a secret: makes the game master answer from src/gm/fake.ts, never Claude.
  GAME_MASTER: "fake",
} as const;

/** The header a Shortcut sends. */
export const SHORTCUT_HEADERS = { authorization: `Bearer ${E2E_SECRETS.SHORTCUT_TOKEN}` };

/** Where the sign-in setup project saves the signed-in cookie for every other spec. */
export const SIGNED_IN_STATE = ".wrangler/e2e-signed-in.json";
