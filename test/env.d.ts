// Test-only binding: the migrations, read in Node by vitest.config.ts and
// applied inside the Workers runtime by apply-migrations.ts.
declare namespace Cloudflare {
  interface Env {
    TEST_MIGRATIONS: import("cloudflare:test").D1Migration[];
  }
}
