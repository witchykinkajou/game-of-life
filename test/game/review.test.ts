import { describe, expect, it } from "vitest";
import { REVIEW_WEEK_DAYS, STALL_DAYS } from "../../src/game/config";
import { addDays, localDate } from "../../src/game/dates";
import type { NodeState } from "../../src/game/nodes";
import { weekReview, type ReviewCheckin, type ReviewNode } from "../../src/game/review";
import type { ActiveSpan } from "../../src/game/targets";
import type { AreaMode } from "../../src/game/areas";

// game-rules.md § Sunday review: the week's facts, decided without a database.
const today = "2027-01-17";
const walk = { id: 1, label: "Walked 20 minutes" };
const read = { id: 2, label: "Read a chapter" };

function node(id: number, state: NodeState, options: { mode?: AreaMode; tracker?: number | null; title?: string } = {}): ReviewNode {
  const mode = options.mode ?? "full";
  return {
    id,
    title: options.title ?? `Level ${String(id)}`,
    state,
    area: { name: mode === "full" ? "Physical health" : "Relationships", mode },
    branch: { name: "A branch" },
    target: options.tracker === null || options.tracker === undefined ? null : { tracker: { id: options.tracker } },
  };
}

function review(input: {
  checkins?: ReviewCheckin[];
  nodes?: ReviewNode[];
  spans?: [number, ActiveSpan[]][];
  xpEvents?: { nodeId: number; amount: number }[];
  today?: string;
}) {
  return weekReview({
    today: input.today ?? today,
    checkins: input.checkins ?? [],
    nodes: input.nodes ?? [],
    spans: new Map(input.spans ?? []),
    xpEvents: input.xpEvents ?? [],
  });
}

const ago = (n: number): string => addDays(today, -n);

describe("weekReview: the week", () => {
  it("is the 7 local days ending today", () => {
    expect(REVIEW_WEEK_DAYS).toBe(7);
    expect(review({})).toMatchObject({ from: "2027-01-11", to: today });
  });

  it("counts a tracker's check-ins on 4 of the 7 days", () => {
    const days = [ago(0), ago(2), ago(3), ago(6)];
    const { checkins } = review({ checkins: days.map((day) => ({ tracker: walk, day })) });
    expect(checkins).toEqual([{ label: "Walked 20 minutes", days: 4 }]);
  });

  it("leaves out a check-in exactly 7 days ago, and any after today", () => {
    const { checkins } = review({ checkins: [{ tracker: walk, day: ago(7) }, { tracker: read, day: addDays(today, 1) }] });
    expect(checkins).toEqual([]);
  });

  it("counts each tracker once a day, busiest first, and doesn't list a quiet tracker", () => {
    const { checkins } = review({
      checkins: [
        { tracker: read, day: ago(1) },
        { tracker: walk, day: ago(1) },
        { tracker: walk, day: ago(2) },
        { tracker: walk, day: ago(2) },
      ],
    });
    expect(checkins).toEqual([
      { label: "Walked 20 minutes", days: 2 },
      { label: "Read a chapter", days: 1 },
    ]);
  });

  it("at the Detroit midnight edge, the week moves with the local date, not the UTC one", () => {
    // 23:59 on Jan 16 in Detroit is 04:59 UTC on Jan 17.
    const lateSaturday = localDate(new Date("2027-01-17T04:59:00Z"));
    const earlySunday = localDate(new Date("2027-01-17T05:01:00Z"));
    expect(lateSaturday).toBe("2027-01-16");
    expect(earlySunday).toBe("2027-01-17");
    const checkins = [{ tracker: walk, day: "2027-01-10" }];
    expect(review({ today: lateSaturday, checkins }).checkins).toEqual([{ label: "Walked 20 minutes", days: 1 }]);
    expect(review({ today: earlySunday, checkins }).checkins).toEqual([]);
  });
});

describe("weekReview: finished levels", () => {
  it("lists a finish this week with its XP, and leaves out one last week", () => {
    const { finished } = review({
      nodes: [node(1, "done", { title: "Run a mile" }), node(2, "done", { title: "Walk a 5K" })],
      spans: [
        [1, [{ from: ago(20), to: ago(1) }]],
        [2, [{ from: ago(30), to: ago(7) }]],
      ],
      xpEvents: [
        { nodeId: 1, amount: 40 },
        { nodeId: 2, amount: 20 },
      ],
    });
    expect(finished).toEqual([{ id: 1, title: "Run a mile", areaName: "Physical health", day: ago(1), xp: 40 }]);
  });

  it("effort areas are never scored: a finished effort level shows no XP, even with an event", () => {
    const { finished } = review({
      nodes: [node(1, "done", { mode: "effort" }), node(2, "done", { mode: "undecided" })],
      spans: [
        [1, [{ from: ago(3), to: today }]],
        [2, [{ from: ago(3), to: today }]],
      ],
      xpEvents: [{ nodeId: 1, amount: 40 }],
    });
    expect(finished.map((level) => level.xp)).toEqual([null, null]);
  });

  it("takes a level's finish day from its last span, after a shelve", () => {
    const { finished } = review({
      nodes: [node(1, "done")],
      spans: [
        [
          1,
          [
            { from: ago(30), to: ago(20) },
            { from: ago(5), to: ago(2) },
          ],
        ],
      ],
    });
    expect(finished.map((level) => level.day)).toEqual([ago(2)]);
  });
});

describe("weekReview: active levels and stalls", () => {
  it(`sets the stall at ${String(STALL_DAYS)} days`, () => {
    expect(STALL_DAYS).toBe(14);
  });

  it("lists each active level with the day it was first started", () => {
    const { active } = review({
      nodes: [node(1, "active", { tracker: walk.id })],
      spans: [
        [
          1,
          [
            { from: ago(12), to: ago(10) },
            { from: ago(3), to: null },
          ],
        ],
      ],
    });
    expect(active).toEqual([{ id: 1, title: "Level 1", areaName: "Physical health", firstDay: ago(12) }]);
  });

  it("isn't stalled at 13 days with no check-in, and is at 14", () => {
    const at = (days: number) => review({ nodes: [node(1, "active", { tracker: walk.id })], spans: [[1, [{ from: ago(days), to: null }]]] }).quiet;
    expect(at(13)).toEqual([]);
    expect(at(14)).toEqual([{ id: 1, title: "Level 1", areaName: "Physical health", scored: true, reason: "no-progress" }]);
  });

  it("counts from the last check-in its target counted: 13 days after it, not stalled; 14, stalled", () => {
    const at = (days: number) =>
      review({
        nodes: [node(1, "active", { tracker: walk.id })],
        spans: [[1, [{ from: ago(40), to: null }]]],
        checkins: [{ tracker: walk, day: ago(days) }],
      }).quiet;
    expect(at(13)).toEqual([]);
    expect(at(14)).toHaveLength(1);
  });

  it("a check-in on another tracker, or from before the level started, isn't progress", () => {
    const { quiet } = review({
      nodes: [node(1, "active", { tracker: walk.id })],
      spans: [[1, [{ from: ago(20), to: null }]]],
      checkins: [
        { tracker: read, day: ago(1) },
        { tracker: walk, day: ago(25) },
      ],
    });
    expect(quiet).toHaveLength(1);
  });

  it("shelved days don't count toward a stall", () => {
    const at = (restarted: number) =>
      review({
        nodes: [node(1, "active", { tracker: walk.id })],
        spans: [
          [
            1,
            [
              { from: ago(40), to: ago(35) },
              { from: ago(restarted), to: null },
            ],
          ],
        ],
      }).quiet;
    // 5 active days after the first start, then the restart day and each day since: 5 + 8 = 13, and 5 + 9 = 14.
    expect(at(7)).toEqual([]);
    expect(at(8)).toHaveLength(1);
  });

  it("a level with no target is stalled after 14 active days", () => {
    const at = (days: number) => review({ nodes: [node(1, "active")], spans: [[1, [{ from: ago(days), to: null }]]] }).quiet;
    expect(at(13)).toEqual([]);
    expect(at(14)).toEqual([{ id: 1, title: "Level 1", areaName: "Physical health", scored: true, reason: "no-target" }]);
  });

  it("effort areas are never scored: a quiet effort level is marked unscored, so it's never called stalled", () => {
    const { quiet } = review({
      nodes: [node(1, "active", { mode: "effort", tracker: walk.id }), node(2, "active", { mode: "undecided" })],
      spans: [
        [1, [{ from: ago(20), to: null }]],
        [2, [{ from: ago(20), to: null }]],
      ],
    });
    expect(quiet.map((level) => [level.scored, level.reason])).toEqual([
      [false, "no-progress"],
      [false, "no-target"],
    ]);
  });

  it("a shelved level is never stalled, and is listed as one to start", () => {
    const { quiet, active, startable } = review({
      nodes: [node(1, "shelved", { tracker: walk.id, title: "Swim 10 laps" })],
      spans: [[1, [{ from: ago(60), to: ago(30) }]]],
    });
    expect(quiet).toEqual([]);
    expect(active).toEqual([]);
    expect(startable).toEqual([{ id: 1, title: "Swim 10 laps", areaName: "Physical health", branchName: "A branch", shelved: true }]);
  });
});

describe("weekReview: levels to start", () => {
  it("lists available and shelved levels, never locked, active or done ones", () => {
    const { startable } = review({
      nodes: [node(1, "available"), node(2, "locked"), node(3, "shelved"), node(4, "active"), node(5, "done")],
      spans: [[4, [{ from: today, to: null }]]],
    });
    expect(startable.map((level) => [level.id, level.shelved])).toEqual([
      [1, false],
      [3, true],
    ]);
  });
});
