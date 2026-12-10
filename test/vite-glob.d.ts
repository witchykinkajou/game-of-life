// Vite rewrites import.meta.glob at test time, but vite isn't a direct
// dependency, so its types aren't installed. This declares only the one call
// the tests make, with unknown values that each test narrows at runtime.
interface ImportMeta {
  glob(
    patterns: string | readonly string[],
    options: { readonly query: "?raw"; readonly import: "default"; readonly eager: true },
  ): Record<string, unknown>;
}
