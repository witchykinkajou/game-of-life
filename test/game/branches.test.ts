import { describe, expect, it } from "vitest";
import { deleteBranch, editedStates, HAS_DONE_MESSAGE, HAS_DONE_MESSAGE_UNSCORED, isEditable, isStarted } from "../../src/game/branches";
import { NODE_STATES } from "../../src/game/nodes";

describe("isStarted and isEditable", () => {
  it("count active, shelved and done as started, and only the rest as editable", () => {
    expect(NODE_STATES.filter(isStarted)).toEqual(["active", "shelved", "done"]);
    expect(NODE_STATES.filter(isEditable)).toEqual(["locked", "available"]);
  });
});

describe("editedStates", () => {
  it("makes a lone new first level available, never active", () => {
    expect(editedStates([null])).toEqual(["available"]);
  });

  it("keeps started levels as they are", () => {
    expect(editedStates(["done", "active", null])).toEqual(["done", "active", "locked"]);
    expect(editedStates(["done", "shelved", null, null])).toEqual(["done", "shelved", "locked", "locked"]);
  });

  it("opens a level added after a finished branch, as finishing would", () => {
    expect(editedStates(["done", "done", null])).toEqual(["done", "done", "available"]);
  });

  it("makes the new first level available when the old first one was removed", () => {
    expect(editedStates([null, null])).toEqual(["available", "locked"]);
  });

  it("refuses a branch with no levels", () => {
    expect(() => editedStates([])).toThrow(RangeError);
  });
});

describe("XP never goes down: deleteBranch", () => {
  it("allows a branch with no done level, active and shelved included", () => {
    expect(deleteBranch(["available", "locked"], true)).toEqual({ ok: true });
    expect(deleteBranch(["active", "locked"], true)).toEqual({ ok: true });
    expect(deleteBranch(["shelved"], false)).toEqual({ ok: true });
  });

  it("refuses a branch with a done level, so its XP event stays", () => {
    expect(deleteBranch(["done", "available"], true)).toEqual({ ok: false, reason: "has-done", message: HAS_DONE_MESSAGE });
  });

  it("says no XP in an effort area (effort areas are never scored)", () => {
    const refusal = deleteBranch(["done"], false);
    expect(refusal).toEqual({ ok: false, reason: "has-done", message: HAS_DONE_MESSAGE_UNSCORED });
    expect(HAS_DONE_MESSAGE_UNSCORED).not.toMatch(/\bXP\b/);
  });
});
