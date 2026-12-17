import { expect, type APIRequestContext } from "@playwright/test";

// Test data, added through the add-branch form the way the player adds it.

export type Level = { title: string; finish: string; tracker?: string; count?: string; kind?: "rolling" | "total"; window?: string; xp?: string };

export async function addBranch(request: APIRequestContext, area: string, name: string, levels: Level[]): Promise<void> {
  const form: Record<string, string> = { rows: String(levels.length), name };
  levels.forEach((level, i) => {
    form[`kind-${String(i)}`] = "rolling";
    for (const [key, value] of Object.entries(level)) form[`${key}-${String(i)}`] = value;
  });
  const res = await request.post(`/areas/${area}/branches`, { form, maxRedirects: 0 });
  expect(res.status()).toBe(303);
  // A signed-out request gets a 303 too, to /sign-in.
  expect(res.headers()["location"]).toMatch(/^\/branches\/\d+$/);
}
