import { env } from "cloudflare:workers";
import { expect } from "vitest";
import { getAreaBySlug } from "../../src/db/areas";
import { createBranch, getBranch, type NewLevel } from "../../src/db/branches";
import { trackerSlug } from "../../src/db/trackers";
import { localDate } from "../../src/game/dates";
import { initialStates } from "../../src/game/nodes";
import app from "../../src/index";

// Shared by the route tests for the home screen and the node moves.

export type LevelSpec = {
  title: string;
  finish?: string;
  target?: NewLevel["target"];
  /** XP for a full-game level. Ignored in effort and undecided areas, which store none. */
  xp?: number;
};

/** Today in Rob's time zone, by the same clock the app reads. */
export function today(): string {
  return localDate(new Date());
}

/** Saves a branch the way the add-branch form does, and returns its level ids in order. */
export async function addBranch(areaSlug: string, name: string, levels: LevelSpec[]): Promise<number[]> {
  const area = await getAreaBySlug(env.DB, areaSlug);
  if (area === null) throw new Error(`no area ${areaSlug}`);
  const states = initialStates(levels.length);
  const id = await createBranch(
    env.DB,
    {
      areaId: area.id,
      name,
      goal: null,
      reward: null,
      deadline: null,
      levels: levels.map((level, i) => ({
        title: level.title,
        finishLine: level.finish ?? `${level.title}, done`,
        target: level.target ?? null,
        xp: area.mode === "full" ? (level.xp ?? 20) : null,
        reward: null,
        state: states[i] ?? "locked",
      })),
    },
    new Date(),
  );
  const branch = await getBranch(env.DB, id);
  if (branch === null) throw new Error("branch not saved");
  return branch.levels.map((level) => level.id);
}

// Hono escapes apostrophes in text; the tests read them back as typed.
function unescape(html: string): string {
  return html.replaceAll("&#39;", "'");
}

export async function get(path: string): Promise<{ status: number; html: string }> {
  const res = await app.request(path, {}, env);
  return { status: res.status, html: unescape(await res.text()) };
}

export async function post(path: string): Promise<Response> {
  return app.request(path, { method: "POST" }, env);
}

export async function move(action: "start" | "shelve" | "finish", id: number): Promise<Response> {
  return post(`/nodes/${String(id)}/${action}`);
}

export async function number(sql: string, ...binds: (string | number)[]): Promise<number> {
  const n = await env.DB.prepare(sql)
    .bind(...binds)
    .first("n");
  if (typeof n !== "number") throw new Error(`no number from ${sql}`);
  return n;
}

export async function stateOf(id: number): Promise<string> {
  const state = await env.DB.prepare("SELECT state FROM nodes WHERE id = ?").bind(id).first("state");
  if (typeof state !== "string") throw new Error(`no node ${String(id)}`);
  return state;
}

export async function activeCount(): Promise<number> {
  return number("SELECT count(*) AS n FROM nodes WHERE state = 'active'");
}

export async function xpTotal(): Promise<number> {
  return number("SELECT coalesce(sum(amount), 0) AS n FROM xp_events");
}

export async function xpEventsFor(nodeId: number): Promise<number> {
  return number("SELECT count(*) AS n FROM xp_events WHERE node_id = ?", nodeId);
}

/** Records a check-in straight into the table. B-151 builds the ways Rob makes them. */
export async function checkIn(trackerLabel: string, day: string): Promise<void> {
  await env.DB.prepare(
    "INSERT INTO checkins (tracker_id, day, source, created_at) VALUES ((SELECT id FROM trackers WHERE slug = ?), ?, 'test', ?)",
  )
    .bind(trackerSlug(trackerLabel), day, new Date().toISOString())
    .run();
}

/** Moves a node's open span back, as if it had been started `day`. */
export async function startedOn(nodeId: number, day: string): Promise<void> {
  await env.DB.prepare("UPDATE active_spans SET from_day = ? WHERE node_id = ? AND to_day IS NULL").bind(day, nodeId).run();
}

/**
 * Storage is shared by the tests in a file, and the 3-active cap is global.
 * This takes every node an earlier test left in play out of it, so each test
 * starts with nothing active and nothing to start.
 */
export async function clearPlay(): Promise<void> {
  await env.DB.batch([
    env.DB.prepare("UPDATE active_spans SET to_day = from_day WHERE to_day IS NULL"),
    env.DB.prepare("UPDATE nodes SET state = 'done' WHERE state IN ('available', 'active', 'shelved')"),
  ]);
}

/** The markup of one <section>, found by its h2 heading. */
export function section(html: string, heading: string): string {
  const start = html.indexOf(`>${heading}</h2>`);
  if (start === -1) throw new Error(`no section headed ${heading}`);
  const end = html.indexOf("</section>", start);
  return html.slice(start, end);
}

export function hasSection(html: string, heading: string): boolean {
  return html.includes(`>${heading}</h2>`);
}

/** The markup of the card (<li class="card...">) that holds a node's title. */
export function card(html: string, title: string): string {
  const at = html.indexOf(`>${title}<`);
  if (at === -1) throw new Error(`no card for ${title}`);
  const start = html.lastIndexOf('<li class="card', at);
  const end = html.indexOf("</li>", at);
  if (start === -1 || end === -1) throw new Error(`no card around ${title}`);
  return html.slice(start, end);
}

/** Visible text: tags removed, spaces collapsed. */
export function textOf(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export const bannedEverywhere = ["streak", "missed", "failed", "behind", "overdue", "penalty"];
export const bannedInEffortAreas = ["xp", "points", "score", "grade", "rank", "percent", "level-up"];

/** Fails if markup shows anything that scores: a banned word, a percentage, or a bar. */
export function expectUnscored(markup: string): void {
  const lower = markup.toLowerCase();
  const text = textOf(lower);
  for (const word of bannedInEffortAreas) expect(text).not.toMatch(new RegExp(`\\b${word}\\b`));
  expect(text).not.toContain("%");
  expect(lower).not.toContain("<progress");
  expect(lower).not.toContain("progressbar");
  expect(lower).not.toContain("<meter");
}
