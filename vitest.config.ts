import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig(async () => {
  const migrations = await readD1Migrations("./migrations");
  return {
    plugins: [
      cloudflareTest({
        wrangler: { configPath: "./wrangler.jsonc" },
        miniflare: {
          bindings: {
            TEST_MIGRATIONS: migrations,
            // Made-up values for tests only. They win over any .dev.vars.
            APP_PASSPHRASE: "four plain test words",
            SHORTCUT_TOKEN: "made-up-shortcut-token-for-tests",
            SESSION_SECRET: "made-up-session-secret-for-tests-only",
            ANTHROPIC_API_KEY: "made-up-anthropic-key-for-tests",
            // The game master answers from src/gm/fake.ts: tests never call Claude.
            GAME_MASTER: "fake",
          },
        },
      }),
    ],
    test: {
      include: ["test/**/*.test.ts", "test/**/*.test.tsx"],
      setupFiles: ["./test/apply-migrations.ts"],
    },
  };
});
