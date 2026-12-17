// Area modes, from game-rules.md § Areas and modes.
// `undecided` behaves exactly like `effort` until the player sets the mode.
export const AREA_MODES = ["full", "effort", "undecided"] as const;

export type AreaMode = (typeof AREA_MODES)[number];

export function isAreaMode(value: unknown): value is AreaMode {
  return AREA_MODES.some((mode) => mode === value);
}

/**
 * Whether an area's levels carry XP and show it. Only `full` areas: `effort` is
 * never scored, and `undecided` behaves like `effort` (invariant 1).
 */
export function isScored(mode: AreaMode): boolean {
  return mode === "full";
}
