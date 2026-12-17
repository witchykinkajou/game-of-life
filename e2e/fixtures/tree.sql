-- Example branches in every level state, for the tree view (B-152). Invented and plain.
-- Three levels are active, set here with SQL, so nothing checks the 3-active cap: load this only into
-- a fresh, throwaway local state (the e2e server's .wrangler/e2e, or .wrangler/examples from
-- runbook.md), never into the dev database.
-- Every row here is created at 2000-01-01T00:00:00.000Z, so tree-cleanup.sql removes exactly these rows.

INSERT INTO trackers (slug, label, created_at) VALUES
  ('walked-20-minutes', 'Walked 20 minutes', '2000-01-01T00:00:00.000Z'),
  ('ran-today', 'Ran today', '2000-01-01T00:00:00.000Z'),
  ('sat-quietly', 'Sat quietly', '2000-01-01T00:00:00.000Z')
ON CONFLICT (slug) DO NOTHING;

-- Physical health: a 4-level branch in mixed states, with a goal, a reward and a deadline.
INSERT INTO branches (area_id, name, goal, reward, deadline, created_at) VALUES
  ((SELECT id FROM areas WHERE slug = 'physical-health'), 'Run a 5K', 'Run a 5K without stopping', 'New running shoes', '2027-03-31', '2000-01-01T00:00:00.000Z');
INSERT INTO nodes (branch_id, position, title, finish_line, target_kind, target_tracker_id, target_count, target_window_days, xp, reward, state) VALUES
  ((SELECT max(id) FROM branches), 1, 'Walk 20 minutes', 'Walked 20 minutes, 3 of the last 7 days, for two weeks', 'rolling', (SELECT id FROM trackers WHERE slug = 'walked-20-minutes'), 3, 7, 20, NULL, 'done'),
  ((SELECT max(id) FROM branches), 2, 'Run a mile', 'Ran a mile without stopping', NULL, NULL, NULL, NULL, 40, NULL, 'active'),
  ((SELECT max(id) FROM branches), 3, 'Run 3K', 'Ran 3K without stopping', 'total', (SELECT id FROM trackers WHERE slug = 'ran-today'), 6, NULL, 80, NULL, 'locked'),
  ((SELECT max(id) FROM branches), 4, 'Run a 5K', 'Ran 5K without stopping', NULL, NULL, NULL, NULL, 150, 'New running shoes', 'locked');

-- Physical health: a shelved level.
INSERT INTO branches (area_id, name, goal, reward, deadline, created_at) VALUES
  ((SELECT id FROM areas WHERE slug = 'physical-health'), 'Stretch', NULL, NULL, NULL, '2000-01-01T00:00:00.000Z');
INSERT INTO nodes (branch_id, position, title, finish_line, target_kind, target_tracker_id, target_count, target_window_days, xp, reward, state) VALUES
  ((SELECT max(id) FROM branches), 1, 'Stretch 5 minutes', 'Stretched 10 times', NULL, NULL, NULL, NULL, 20, NULL, 'done'),
  ((SELECT max(id) FROM branches), 2, 'Touch my toes', 'Touched my toes without bending my knees', NULL, NULL, NULL, NULL, 40, NULL, 'shelved'),
  ((SELECT max(id) FROM branches), 3, 'Hold a plank', 'Held a plank for a minute', NULL, NULL, NULL, NULL, 40, NULL, 'locked');

-- Physical health: a new branch, its first level available.
INSERT INTO branches (area_id, name, goal, reward, deadline, created_at) VALUES
  ((SELECT id FROM areas WHERE slug = 'physical-health'), 'Eat more vegetables', NULL, NULL, NULL, '2000-01-01T00:00:00.000Z');
INSERT INTO nodes (branch_id, position, title, finish_line, target_kind, target_tracker_id, target_count, target_window_days, xp, reward, state) VALUES
  ((SELECT max(id) FROM branches), 1, 'Vegetables with dinner', 'Had vegetables with dinner 5 days in a week', NULL, NULL, NULL, NULL, 20, NULL, 'available'),
  ((SELECT max(id) FROM branches), 2, 'Cook a new vegetable', 'Cooked three vegetables I had never cooked', NULL, NULL, NULL, NULL, 40, NULL, 'locked');

-- Home: a long branch name and a long active level title.
INSERT INTO branches (area_id, name, goal, reward, deadline, created_at) VALUES
  ((SELECT id FROM areas WHERE slug = 'home'), 'Clear out the garage, the shed and the attic before spring, one weekend at a time, and give away what we no longer use', NULL, NULL, NULL, '2000-01-01T00:00:00.000Z');
INSERT INTO nodes (branch_id, position, title, finish_line, target_kind, target_tracker_id, target_count, target_window_days, xp, reward, state) VALUES
  ((SELECT max(id) FROM branches), 1, 'Empty one shelf in the garage and sort everything on it into keep, give away and throw out', 'One shelf is empty', NULL, NULL, NULL, NULL, 20, NULL, 'active'),
  ((SELECT max(id) FROM branches), 2, 'Sort the boxes', 'Every box has a label', NULL, NULL, NULL, NULL, 40, NULL, 'locked');

-- Faith and spirituality (effort): no XP stored, a target in words.
INSERT INTO branches (area_id, name, goal, reward, deadline, created_at) VALUES
  ((SELECT id FROM areas WHERE slug = 'faith-and-spirituality'), 'Ten quiet minutes', 'A quiet start to the day', NULL, NULL, '2000-01-01T00:00:00.000Z');
INSERT INTO nodes (branch_id, position, title, finish_line, target_kind, target_tracker_id, target_count, target_window_days, xp, reward, state) VALUES
  ((SELECT max(id) FROM branches), 1, 'Ten quiet minutes', 'Sat quietly 5 of the last 7 days, for two weeks', 'rolling', (SELECT id FROM trackers WHERE slug = 'sat-quietly'), 5, 7, NULL, NULL, 'active'),
  ((SELECT max(id) FROM branches), 2, 'A reading plan', 'Finished a 30-day reading plan', NULL, NULL, NULL, NULL, NULL, NULL, 'locked');

-- Hobbies (undecided): behaves like effort.
INSERT INTO branches (area_id, name, goal, reward, deadline, created_at) VALUES
  ((SELECT id FROM areas WHERE slug = 'hobbies'), 'Learn guitar', NULL, 'A new set of strings', NULL, '2000-01-01T00:00:00.000Z');
INSERT INTO nodes (branch_id, position, title, finish_line, target_kind, target_tracker_id, target_count, target_window_days, xp, reward, state) VALUES
  ((SELECT max(id) FROM branches), 1, 'Learn one song', 'Played one song start to end', NULL, NULL, NULL, NULL, NULL, NULL, 'available'),
  ((SELECT max(id) FROM branches), 2, 'Learn three songs', 'Played three songs start to end', NULL, NULL, NULL, NULL, NULL, NULL, 'locked');
