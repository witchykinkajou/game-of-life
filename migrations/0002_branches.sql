-- Branches, their levels (nodes), and the trackers a level's target counts.
-- docs/system/architecture.md § Tables. Game numbers (the 28-day window) stay
-- in src/game/config.ts: the checks here only keep rows well formed.

CREATE TABLE trackers (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE CHECK (slug <> ''),
  label TEXT NOT NULL CHECK (label <> ''),
  created_at TEXT NOT NULL
);

CREATE TABLE branches (
  id INTEGER PRIMARY KEY,
  area_id INTEGER NOT NULL REFERENCES areas (id),
  name TEXT NOT NULL CHECK (name <> ''),
  goal TEXT,
  reward TEXT,
  deadline TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX branches_area ON branches (area_id);

CREATE TABLE nodes (
  id INTEGER PRIMARY KEY,
  branch_id INTEGER NOT NULL REFERENCES branches (id),
  position INTEGER NOT NULL CHECK (position >= 1),
  title TEXT NOT NULL CHECK (title <> ''),
  finish_line TEXT NOT NULL CHECK (finish_line <> ''),
  target_kind TEXT CHECK (target_kind IN ('rolling', 'total')),
  target_tracker_id INTEGER REFERENCES trackers (id),
  target_count INTEGER,
  target_window_days INTEGER,
  -- XP is null in effort and undecided areas, and never 0 or less (invariant 2).
  xp INTEGER CHECK (xp > 0),
  reward TEXT,
  state TEXT NOT NULL CHECK (state IN ('locked', 'available', 'active', 'shelved', 'done')),
  UNIQUE (branch_id, position),
  -- A target is all or nothing, and a rolling window holds at least its count.
  CHECK (
    (target_kind IS NULL AND target_tracker_id IS NULL AND target_count IS NULL AND target_window_days IS NULL)
    OR (target_kind = 'total' AND target_tracker_id IS NOT NULL AND target_count >= 1 AND target_window_days IS NULL)
    OR (target_kind = 'rolling' AND target_tracker_id IS NOT NULL AND target_count >= 1 AND target_window_days >= target_count)
  )
);

CREATE INDEX nodes_state ON nodes (state);
