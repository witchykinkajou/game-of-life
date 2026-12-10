import { type AreaMode, isAreaMode } from "../game/areas";

export type Area = {
  id: number;
  slug: string;
  name: string;
  mode: AreaMode;
  sort: number;
};

function toArea(row: Record<string, unknown>): Area {
  const { id, slug, name, mode, sort } = row;
  if (
    typeof id !== "number" ||
    typeof slug !== "string" ||
    typeof name !== "string" ||
    typeof sort !== "number" ||
    !isAreaMode(mode)
  ) {
    throw new TypeError("areas: unexpected row shape");
  }
  return { id, slug, name, mode, sort };
}

export async function listAreas(db: D1Database): Promise<Area[]> {
  const { results } = await db.prepare("SELECT id, slug, name, mode, sort FROM areas ORDER BY sort").all();
  return results.map(toArea);
}
