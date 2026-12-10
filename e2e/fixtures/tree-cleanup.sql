-- Removes exactly the rows tree.sql added (created at 2000-01-01T00:00:00.000Z), and nothing else.
-- A tracker another level still counts stays.

DELETE FROM nodes WHERE branch_id IN (SELECT id FROM branches WHERE created_at = '2000-01-01T00:00:00.000Z');
DELETE FROM branches WHERE created_at = '2000-01-01T00:00:00.000Z';
DELETE FROM trackers
WHERE created_at = '2000-01-01T00:00:00.000Z'
  AND id NOT IN (SELECT target_tracker_id FROM nodes WHERE target_tracker_id IS NOT NULL);
