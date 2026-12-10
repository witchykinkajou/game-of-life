// Area modes, from game-rules.md § Areas and modes.
// `undecided` behaves exactly like `effort` until Rob sets the mode.
export const AREA_MODES = ["full", "effort", "undecided"] as const;

export type AreaMode = (typeof AREA_MODES)[number];

export function isAreaMode(value: unknown): value is AreaMode {
  return AREA_MODES.some((mode) => mode === value);
}
