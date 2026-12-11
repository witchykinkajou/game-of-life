import { describe, expect, it } from "vitest";
import { readSecrets, sameSecret, secureCookie, SESSION_SECONDS, signSession, verifySession } from "../../src/auth/session";

const SECRET = "a made-up session secret for tests only";
const NOW = new Date("2027-01-15T12:00:00Z");

function at(seconds: number): Date {
  return new Date(NOW.getTime() + seconds * 1000);
}

describe("signSession and verifySession", () => {
  it("holds only when it was issued and a signature", async () => {
    expect(await signSession(SECRET, NOW)).toMatch(/^v1\.\d+\.[0-9a-f]{64}$/);
  });

  it("accepts a value it signed, for a year", async () => {
    const value = await signSession(SECRET, NOW);
    expect(await verifySession(SECRET, value, NOW)).toBe(true);
    expect(await verifySession(SECRET, value, at(SESSION_SECONDS - 1))).toBe(true);
  });

  it("refuses it once a year has passed", async () => {
    const value = await signSession(SECRET, NOW);
    expect(await verifySession(SECRET, value, at(SESSION_SECONDS))).toBe(false);
  });

  it("refuses one issued more than a minute in the future", async () => {
    const value = await signSession(SECRET, NOW);
    expect(await verifySession(SECRET, value, at(-59))).toBe(true);
    expect(await verifySession(SECRET, value, at(-61))).toBe(false);
  });

  it("refuses a value signed with another secret", async () => {
    const value = await signSession("another made-up secret", NOW);
    expect(await verifySession(SECRET, value, NOW)).toBe(false);
  });

  it("refuses a changed issue time or a changed signature", async () => {
    const value = await signSession(SECRET, NOW);
    const [version, issued, signature] = value.split(".");
    if (version === undefined || issued === undefined || signature === undefined) throw new Error("not three parts");
    const flipped = signature.endsWith("0") ? `${signature.slice(0, -1)}1` : `${signature.slice(0, -1)}0`;
    expect(await verifySession(SECRET, `${version}.${String(Number(issued) + 1)}.${signature}`, NOW)).toBe(false);
    expect(await verifySession(SECRET, `${version}.${issued}.${flipped}`, NOW)).toBe(false);
    expect(await verifySession(SECRET, `${version}.${issued}.${signature.toUpperCase()}`, NOW)).toBe(false);
  });

  it("refuses values that aren't its shape", async () => {
    const value = await signSession(SECRET, NOW);
    const shapes = ["", "v1", "v1.", `${value}.`, `.${value}`, value.replace("v1.", "v2."), value.replace(/\.\d+\./, ".abc."), `${value}0`, value.slice(0, -1), "x".repeat(5000)];
    for (const shape of shapes) expect(await verifySession(SECRET, shape, NOW), shape.slice(0, 40)).toBe(false);
  });
});

describe("sameSecret", () => {
  it("is true only for exactly the same text", async () => {
    expect(await sameSecret("four plain test words", "four plain test words")).toBe(true);
    expect(await sameSecret("four plain test word", "four plain test words")).toBe(false);
    expect(await sameSecret("four plain test words ", "four plain test words")).toBe(false);
    expect(await sameSecret("Four plain test words", "four plain test words")).toBe(false);
    expect(await sameSecret("", "four plain test words")).toBe(false);
    expect(await sameSecret("x".repeat(5000), "four plain test words")).toBe(false);
  });
});

describe("readSecrets", () => {
  const all = { APP_PASSPHRASE: "made-up passphrase", SHORTCUT_TOKEN: "made-up token", SESSION_SECRET: "made-up secret" };

  it("reads the three secrets", () => {
    expect(readSecrets(all)).toEqual({ passphrase: "made-up passphrase", shortcutToken: "made-up token", sessionSecret: "made-up secret" });
  });

  it("gives null when any one is missing or empty, so every route refuses", () => {
    for (const name of ["APP_PASSPHRASE", "SHORTCUT_TOKEN", "SESSION_SECRET"] as const) {
      const missing = Object.fromEntries(Object.entries(all).filter(([key]) => key !== name));
      expect(readSecrets(missing), `${name} missing`).toBeNull();
      expect(readSecrets({ ...all, [name]: "" }), `${name} empty`).toBeNull();
    }
  });
});

describe("secureCookie", () => {
  it("is Secure on any public host, even over plain http", () => {
    expect(secureCookie(new URL("https://life.example.com/sign-in"))).toBe(true);
    expect(secureCookie(new URL("http://life.example.com/sign-in"))).toBe(true);
    expect(secureCookie(new URL("http://172.32.0.1/sign-in"))).toBe(true);
    expect(secureCookie(new URL("http://172.15.0.1/sign-in"))).toBe(true);
  });

  it("keeps Secure on names that only look local", () => {
    for (const url of ["http://192.168.1.20.example.com", "http://10.0.0.5.nip.io", "http://127.0.0.1.example.com", "http://localhost.example.com", "http://mylocalhost"]) {
      expect(secureCookie(new URL(`${url}/sign-in`)), url).toBe(true);
    }
  });

  it("drops Secure only for plain http to the Mac or the Wi-Fi, where wrangler dev runs", () => {
    for (const url of ["http://localhost:8787", "http://127.0.0.1:8799", "http://[::1]:8787", "http://192.168.1.20:8787", "http://10.0.0.5:8787", "http://172.16.0.1:8787", "http://172.31.255.255:8787"]) {
      expect(secureCookie(new URL(`${url}/sign-in`)), url).toBe(false);
    }
  });

  it("keeps Secure for https on the Mac", () => {
    expect(secureCookie(new URL("https://localhost:8787/sign-in"))).toBe(true);
  });
});
