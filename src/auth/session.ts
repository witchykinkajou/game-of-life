// Sign-in (B-153, privacy.md § Access). One player, one passphrase: no user
// table and no session table. A session is a cookie holding the moment it was
// issued and an HMAC-SHA-256 of that, keyed by SESSION_SECRET. Pure Web Crypto,
// no Hono, so it's tested without a request.

export const SESSION_COOKIE = "session";

/** One year. The player signs in once per device; the app lives on the home screen. */
export const SESSION_SECONDS = 365 * 24 * 60 * 60;

/** How far in the future an issue time may be, for clocks that differ a little. */
const SKEW_SECONDS = 60;

const VERSION = "v1";
const SHAPE = /^v1\.(\d{1,12})\.([0-9a-f]{64})$/;
const encoder = new TextEncoder();

export type Secrets = { passphrase: string; shortcutToken: string; sessionSecret: string };
type SecretName = "APP_PASSPHRASE" | "SHORTCUT_TOKEN" | "SESSION_SECRET";

/**
 * The three secrets, or null if any is missing or empty. `wrangler types` says
 * they're strings, but a Worker deployed before `wrangler secret put` has none,
 * so this takes them as optional. Null means every route refuses (fails closed).
 */
export function readSecrets(env: Partial<Record<SecretName, string>>): Secrets | null {
  const passphrase = env.APP_PASSPHRASE ?? "";
  const shortcutToken = env.SHORTCUT_TOKEN ?? "";
  const sessionSecret = env.SESSION_SECRET ?? "";
  if (passphrase === "" || shortcutToken === "" || sessionSecret === "") return null;
  return { passphrase, shortcutToken, sessionSecret };
}

function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

function toHex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

/** A cookie value: `v1.<issued, unix seconds>.<signature, hex>`. Nothing else. */
export async function signSession(secret: string, now: Date): Promise<string> {
  const payload = `${VERSION}.${String(Math.floor(now.getTime() / 1000))}`;
  const signature = await crypto.subtle.sign("HMAC", await hmacKey(secret), encoder.encode(payload));
  return `${payload}.${toHex(signature)}`;
}

/**
 * True for a value signSession made with this secret, issued less than a year
 * ago and not more than a minute ahead. crypto.subtle.verify compares the
 * signature in constant time.
 */
export async function verifySession(secret: string, value: string, now: Date): Promise<boolean> {
  const match = SHAPE.exec(value);
  const issued = match?.[1];
  const signature = match?.[2];
  if (issued === undefined || signature === undefined) return false;
  const valid = await crypto.subtle.verify("HMAC", await hmacKey(secret), fromHex(signature), encoder.encode(`${VERSION}.${issued}`));
  if (!valid) return false;
  const age = Math.floor(now.getTime() / 1000) - Number(issued);
  return age >= -SKEW_SECONDS && age < SESSION_SECONDS;
}

/**
 * Constant-time equality for the passphrase and the Shortcut token. Both sides
 * are hashed first, so the comparison is always 32 bytes against 32 and the
 * length of the real one never shows in the timing.
 */
export async function sameSecret(given: string, expected: string): Promise<boolean> {
  const [a, b] = await Promise.all([crypto.subtle.digest("SHA-256", encoder.encode(given)), crypto.subtle.digest("SHA-256", encoder.encode(expected))]);
  return crypto.subtle.timingSafeEqual(a, b);
}

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/;

/**
 * Loopback and private-network addresses, where only wrangler dev runs. The
 * whole hostname is matched, by exact name or by octets, so a public name that
 * starts with one (192.168.1.20.example.com) is not local.
 */
function isLocalHost(hostname: string): boolean {
  if (hostname === "localhost" || hostname === "[::1]") return true;
  const match = IPV4.exec(hostname);
  if (match === null) return false;
  const a = Number(match[1]);
  const b = Number(match[2]);
  return a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}

/**
 * Whether the session cookie is Secure. Always, except plain http to the Mac
 * or the Wi-Fi (`pnpm dev`, the iPhone over Wi-Fi): Safari drops a Secure
 * cookie sent over http, so sign-in there would loop. A public host is always
 * Secure, even over http.
 */
export function secureCookie(url: URL): boolean {
  return url.protocol !== "http:" || !isLocalHost(url.hostname);
}
