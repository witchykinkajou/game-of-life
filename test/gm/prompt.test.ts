import { describe, expect, it } from "vitest";
import { retryPrompt, systemPrompt, userPrompt, type GoalInput } from "../../src/gm/prompt";

const input: GoalInput = {
  area: { name: "Physical health", mode: "full" },
  goal: "Run a 5K",
  now: "I walk most days",
  deadline: "2027-03-01",
  obstacles: "",
  question: "",
  answer: "",
  branchNames: ["Walk more", "Sleep by 11"],
  today: "2027-01-02",
};

describe("systemPrompt", () => {
  it("a full-game area: carries the branch rules and suggests XP", () => {
    const text = systemPrompt("full");
    expect(text).toContain("The goal is the last level");
    expect(text).toContain("one to four weeks with a clear finish line");
    expect(text).toContain("Level 1 is almost too easy, so the first win comes within a week");
    expect(text).toContain("isn't realistic");
    expect(text).toContain("The verb test");
    expect(text).toContain("Never choose the goal for the player");
    expect(text).toContain('as kind "sharpen"');
    expect(text).toContain("full-game area: each level carries XP");
    expect(text).not.toContain("effort-only area");
  });

  it("effort areas are never scored: an effort area's prompt asks for efforts, never outcomes, and no XP", () => {
    for (const mode of ["effort", "undecided"] as const) {
      const text = systemPrompt(mode);
      expect(text).toContain("effort-only area");
      expect(text).toContain("never an outcome");
      expect(text).toContain("Set xp to null on every level");
      expect(text).not.toContain("full-game area");
    }
  });

  it("has no em dash", () => {
    expect(systemPrompt("full") + systemPrompt("effort")).not.toContain("\u2014");
  });
});

describe("userPrompt", () => {
  it("carries the area, today, the area's branch names, the goal and the three answers", () => {
    const text = userPrompt(input);
    expect(text).toContain("Area: Physical health");
    expect(text).toContain("Today: 2027-01-02");
    expect(text).toContain("Branches already in this area: Walk more; Sleep by 11");
    expect(text).toContain("Goal: Run a 5K");
    expect(text).toContain("Where I am now: I walk most days");
    expect(text).toContain("Deadline: 2027-03-01");
    expect(text).toContain("What's gotten in the way before: (left blank)");
    expect(text).not.toContain("Your question");
  });

  it("adds the sharpening question and Rob's answer when there was one", () => {
    const text = userPrompt({ ...input, question: "What would it look like?", answer: "Running without stopping" });
    expect(text).toContain("Your question: What would it look like?");
    expect(text).toContain("My answer: Running without stopping");
  });
});

it("retryPrompt lists what failed", () => {
  expect(retryPrompt(["Level 1: Write this level's finish line."])).toContain("- Level 1: Write this level's finish line.");
});
