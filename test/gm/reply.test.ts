import { describe, expect, it } from "vitest";
import { readReply } from "../../src/gm/reply";

const level = {
  title: "Walk 20 minutes",
  finish_line: "Walked 20 minutes, 3 of the last 7 days",
  verb: "Walk three times a week",
  flag: "",
  tracker: "Walked 20 minutes",
  count: 3,
  counted: "rolling",
  window_days: 7,
  xp: 20,
};
const goalLevel = { ...level, title: "Run a 5K", finish_line: "Ran 5K without stopping", verb: "Run a 5K", tracker: "", count: null, window_days: null, xp: 150 };

function draft(levels: unknown[] = [level, goalLevel], note = ""): string {
  return JSON.stringify({ kind: "draft", question: "", note, branch: { name: "Run a 5K", goal: "Run a 5K", deadline: "", levels } });
}

describe("readReply", () => {
  it("reads a good draft into the add-branch form's values, XP kept in a full-game area", () => {
    const reply = readReply(draft(undefined, "Tight deadline."), "full");
    if (reply.kind !== "draft") throw new Error(reply.kind);
    expect(reply.values.name).toBe("Run a 5K");
    expect(reply.values.reward).toBe("");
    expect(reply.values.levels).toEqual([
      { title: "Walk 20 minutes", finish: "Walked 20 minutes, 3 of the last 7 days", tracker: "Walked 20 minutes", count: "3", kind: "rolling", window: "7", reward: "", xp: "20" },
      { title: "Run a 5K", finish: "Ran 5K without stopping", tracker: "", count: "", kind: "rolling", window: "", reward: "", xp: "150" },
    ]);
    expect(reply.note).toBe("Tight deadline.");
    expect(reply.verbs).toEqual([
      { verb: "Walk three times a week", flag: "" },
      { verb: "Run a 5K", flag: "" },
    ]);
  });

  it("effort areas are never scored: XP in a draft for an effort or undecided area is dropped", () => {
    for (const mode of ["effort", "undecided"] as const) {
      const reply = readReply(draft(), mode);
      if (reply.kind !== "draft") throw new Error(reply.kind);
      expect(reply.values.levels.map((l) => l.xp)).toEqual(["", ""]);
    }
  });

  it("reads a total target", () => {
    const reply = readReply(draft([{ ...level, counted: "total", window_days: null }]), "full");
    if (reply.kind !== "draft") throw new Error(reply.kind);
    expect(reply.values.levels[0]?.kind).toBe("total");
  });

  it("reads a sharpening reply", () => {
    expect(readReply(JSON.stringify({ kind: "sharpen", question: "What would it look like?", note: "", branch: null }), "full")).toEqual({
      kind: "sharpen",
      question: "What would it look like?",
    });
  });

  it("anything else is unreadable", () => {
    for (const text of [
      "not json",
      "[]",
      JSON.stringify({ kind: "sharpen", question: "" }),
      JSON.stringify({ kind: "other" }),
      JSON.stringify({ kind: "draft", branch: null }),
      draft([]),
      draft(Array.from({ length: 21 }, () => level)),
      draft(["not a level"]),
    ]) {
      expect(readReply(text, "full")).toEqual({ kind: "unreadable" });
    }
  });
});
