import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";

// Runs before each test file. Storage is fresh per test file, not per test,
// so a test that breaks the schema or the data goes in its own file.
await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
