-- Data rules (B-164): an event from a data source checks in a tracker.
-- docs/system/architecture.md § Tables. Matching lives in src/game/data.ts;
-- the checks here only keep rows well formed. A rule never awards XP
-- (game-rules.md invariant 4): it names a tracker and nothing else.
CREATE TABLE data_rules (
  id INTEGER PRIMARY KEY,
  source TEXT NOT NULL CHECK (source IN ('calendar', 'strava')),
  -- calendar: text the event title contains; strava: an activity type. Case is ignored.
  match TEXT NOT NULL CHECK (match <> ''),
  min_minutes INTEGER CHECK (min_minutes IS NULL OR min_minutes >= 1),
  tracker_id INTEGER NOT NULL REFERENCES trackers (id),
  created_at TEXT NOT NULL
);

CREATE INDEX data_rules_tracker ON data_rules (tracker_id);
