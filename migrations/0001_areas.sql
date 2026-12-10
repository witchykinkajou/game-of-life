-- The twelve life areas and their modes, from docs/system/game-rules.md § Areas and modes.
-- `undecided` behaves as `effort` until Rob sets the mode (game-rules.md, Reading).
CREATE TABLE areas (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('full', 'effort', 'undecided')),
  sort INTEGER NOT NULL UNIQUE
);

INSERT INTO areas (slug, name, mode, sort) VALUES
  ('work', 'Work', 'full', 1),
  ('money', 'Money', 'full', 2),
  ('home', 'Home', 'full', 3),
  ('physical-health', 'Physical health', 'full', 4),
  ('faith-and-spirituality', 'Faith and spirituality', 'effort', 5),
  ('marriage', 'Marriage', 'effort', 6),
  ('children', 'Children', 'effort', 7),
  ('relationships', 'Relationships', 'effort', 8),
  ('service-and-giving', 'Service and giving', 'effort', 9),
  ('adventure', 'Adventure', 'effort', 10),
  ('hobbies', 'Hobbies', 'undecided', 11),
  ('mental-and-emotional-health', 'Mental and emotional health', 'undecided', 12);
