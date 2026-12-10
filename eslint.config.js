import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig(
  { ignores: ["node_modules/", ".wrangler/", "test-results/", "playwright-report/", "worker-configuration.d.ts"] },
  {
    // An eslint-disable comment can't take effect: fix the code or the rule.
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: "error" },
  },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        // Every file is linted with full types: Workers code, tests, and the
        // Node side (e2e, configs, scripts).
        project: ["./tsconfig.json", "./test/tsconfig.json", "./tsconfig.node.json"],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // tsc (with checkJs for .js and .mjs) already reports undefined names,
      // as typescript-eslint advises.
      "no-undef": "off",
      // No `as` casts that hide a type. `as const` is still allowed.
      "@typescript-eslint/consistent-type-assertions": ["error", { assertionStyle: "never" }],
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/ban-ts-comment": ["error", { "ts-expect-error": true, "ts-ignore": true, "ts-nocheck": true }],
    },
  },
);
