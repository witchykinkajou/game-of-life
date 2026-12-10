import { Hono, type Context } from "hono";
import { getPlayNode, saveFinish, saveShelve, saveStart } from "../db/nodes";
import { localDate } from "../game/dates";
import { finishNode, shelveNode, startNode } from "../game/nodes";
import { HomePage } from "../views/HomePage";
import { loadHome } from "./home-data";

// Start, shelve and finish. Each loads the node, asks src/game/, and saves
// what it decided. A refusal shows the home screen with its message (409);
// a move that's saved, or lost to a second tap, goes back home (303). A finish
// goes to `/?finished=<id>`, and so does a second tap on Finish.

type AppEnv = { Bindings: Env };

export const nodes = new Hono<AppEnv>();

function nodeId(c: Context<AppEnv>): number | null {
  const id = Number(c.req.param("id"));
  return Number.isSafeInteger(id) ? id : null;
}

async function refuse(c: Context<AppEnv>, message: string): Promise<Response> {
  const data = await loadHome(c.env.DB, localDate(new Date()), null);
  return c.html(<HomePage data={data} refusal={message} />, 409);
}

nodes.post("/nodes/:id{[0-9]+}/start", async (c) => {
  const id = nodeId(c);
  const found = id === null ? null : await getPlayNode(c.env.DB, id);
  if (found === null) return c.notFound();
  const { node, activeCount } = found;
  const decision = startNode(node.state, activeCount);
  if (!decision.ok) return refuse(c, decision.message);
  await saveStart(c.env.DB, { nodeId: node.id, from: node.state, activeCount, today: localDate(new Date()) });
  return c.redirect("/", 303);
});

nodes.post("/nodes/:id{[0-9]+}/shelve", async (c) => {
  const id = nodeId(c);
  const found = id === null ? null : await getPlayNode(c.env.DB, id);
  if (found === null) return c.notFound();
  const decision = shelveNode(found.node.state);
  if (!decision.ok) return refuse(c, decision.message);
  await saveShelve(c.env.DB, { nodeId: found.node.id, today: localDate(new Date()) });
  return c.redirect("/", 303);
});

nodes.post("/nodes/:id{[0-9]+}/finish", async (c) => {
  const id = nodeId(c);
  const found = id === null ? null : await getPlayNode(c.env.DB, id);
  if (found === null) return c.notFound();
  const { node, levels } = found;
  const decision = finishNode({ node, areaMode: node.area.mode, branch: levels });
  // A second tap on Finish: show the finished line again rather than a refusal.
  if (!decision.ok && decision.reason === "already-done") return c.redirect(`/?finished=${String(node.id)}`, 303);
  if (!decision.ok) return refuse(c, decision.message);
  const now = new Date();
  const { saved } = await saveFinish(c.env.DB, { nodeId: node.id, today: localDate(now), now, xp: decision.xp, unlocks: decision.unlocks });
  return c.redirect(saved ? `/?finished=${String(node.id)}` : "/", 303);
});
