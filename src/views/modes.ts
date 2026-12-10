import type { AreaMode } from "../game/areas";

// How each area mode is named on screen. The tree groups areas the way `/` does.

export const MODE_GROUPS: { mode: AreaMode; heading: string; id: string }[] = [
  { mode: "full", heading: "Full game", id: "group-full" },
  { mode: "effort", heading: "Effort only", id: "group-effort" },
  { mode: "undecided", heading: "Not decided yet", id: "group-undecided" },
];

/** The line under an area's name. Effort is said in words (game-rules.md invariant 1). */
export const MODE_WORDS: Record<AreaMode, string> = {
  full: "Full game",
  effort: "Effort only. Levels here count what you put in.",
  undecided: "Not decided yet. For now, levels here count what you put in.",
};
