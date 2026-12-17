import { Hono } from "hono";
import { listReviewCheckins } from "../db/checkins";
import { listActiveSpans, listDoneSince, listPlayNodes } from "../db/nodes";
import { listNodeXp } from "../db/xp";
import { REVIEW_WEEK_DAYS } from "../game/config";
import { addDays, localDate } from "../game/dates";
import { weekReview } from "../game/review";
import { ReviewPage } from "../views/ReviewPage";

// The Sunday review, part 1 (B-158): the week at a glance. Read-only: it loads
// rows, src/game/review.ts decides what they say, and nothing is written.
export const review = new Hono<{ Bindings: Env }>();

review.get("/review", async (c) => {
  const db = c.env.DB;
  const today = localDate(new Date());
  const since = addDays(today, 1 - REVIEW_WEEK_DAYS);
  const [inPlay, done] = await Promise.all([listPlayNodes(db), listDoneSince(db, since)]);
  const nodes = [...inPlay, ...done];
  const trackerIds = inPlay.flatMap((node) => (node.state === "active" && node.target !== null ? [node.target.tracker.id] : []));
  const [checkins, spans, xpEvents] = await Promise.all([
    listReviewCheckins(db, { since, trackerIds }),
    listActiveSpans(
      db,
      nodes.map((node) => node.id),
    ),
    listNodeXp(
      db,
      done.map((node) => node.id),
    ),
  ]);
  return c.html(<ReviewPage review={weekReview({ today, checkins, nodes, spans, xpEvents })} />);
});
