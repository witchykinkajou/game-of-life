-- Check-ins, XP events, and the days each node was active (B-150).
-- docs/system/architecture.md § Tables. B-150 reads check-ins; B-151 writes them.

-- One tracker on one local date (game-rules.md invariant 6).
CREATE TABLE checkins (
  id INTEGER PRIMARY KEY,
  tracker_id INTEGER NOT NULL REFERENCES trackers (id),
  day TEXT NOT NULL CHECK (day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  source TEXT NOT NULL CHECK (source <> ''),
  created_at TEXT NOT NULL,
  UNIQUE (tracker_id, day)
);

-- Append-only, every amount above 0 (game-rules.md invariant 2).
-- A node gives its finishing XP once.
CREATE TABLE xp_events (
  id INTEGER PRIMARY KEY,
  node_id INTEGER NOT NULL REFERENCES nodes (id),
  amount INTEGER NOT NULL CHECK (amount > 0),
  reason TEXT NOT NULL CHECK (reason IN ('node-finished')),
  created_at TEXT NOT NULL,
  UNIQUE (node_id, reason)
);

CREATE TRIGGER xp_events_no_update BEFORE UPDATE ON xp_events
BEGIN
  SELECT RAISE(ABORT, 'xp_events is append-only');
END;

CREATE TRIGGER xp_events_no_delete BEFORE DELETE ON xp_events
BEGIN
  SELECT RAISE(ABORT, 'xp_events is append-only');
END;

-- One row per start: the day it started, and the day it was shelved or
-- finished (null while active). A target counts only check-ins on these days
-- (game-rules.md § Node states).
CREATE TABLE active_spans (
  id INTEGER PRIMARY KEY,
  node_id INTEGER NOT NULL REFERENCES nodes (id),
  from_day TEXT NOT NULL CHECK (from_day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  to_day TEXT CHECK (to_day IS NULL OR (to_day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]' AND to_day >= from_day))
);

CREATE INDEX active_spans_node ON active_spans (node_id);

-- An active node has exactly one open span.
CREATE UNIQUE INDEX active_spans_open ON active_spans (node_id) WHERE to_day IS NULL;
