import { listCheckinDays } from "../db/checkins";
import { getFinishedNode, hasBranches, listActiveSpans, listPlayNodes, type PlayNode } from "../db/nodes";
import { listXpAmounts } from "../db/xp";
import { nextLevel } from "../game/nodes";
import { targetProgress } from "../game/targets";
import { levelProgress, totalXp, xpForFinishing, xpShown, type LevelProgress } from "../game/xp";
import { progressWords, startedWords } from "../views/progress";

// What the home screen shows, loaded from D1 and decided by src/game/.

export type ActiveCard = {
  id: number;
  title: string;
  finishLine: string;
  areaName: string;
  /** The XP finishing it would give, or null in an effort or undecided area (invariant 1). */
  xp: number | null;
  progress: string;
  met: boolean;
};

export type StartCard = {
  id: number;
  title: string;
  branchName: string;
  xp: number | null;
  shelved: boolean;
};

export type AreaGroup = { areaName: string; nodes: StartCard[] };

/** One of today's check-in buttons: a tracker an active node counts. */
export type CheckInButton = { trackerId: number; label: string; inToday: boolean };

/** After a finish: one line, and the level it made available (ui.md principle 2). */
export type Finished = { line: string; next: StartCard | null };

export type HomeData = {
  level: LevelProgress;
  finished: Finished | null;
  checkIns: CheckInButton[];
  active: ActiveCard[];
  available: AreaGroup[];
  hasBranches: boolean;
};

/** Only what finishing would write: never a node's XP number in an effort or undecided area. */
function xpOnFinish(node: PlayNode): number | null {
  return xpForFinishing(node, node.area.mode)?.amount ?? null;
}

function activeCard(
  node: PlayNode,
  today: string,
  spans: Map<number, { from: string; to: string | null }[]>,
  checkinDays: Map<number, string[]>,
): ActiveCard {
  const nodeSpans = spans.get(node.id) ?? [];
  const card = { id: node.id, title: node.title, finishLine: node.finishLine, areaName: node.area.name, xp: xpOnFinish(node) };
  if (node.target === null) {
    // Every active node has an open span; a node made active by hand has none, and reads as started today.
    const firstDay = nodeSpans[0]?.from ?? today;
    return { ...card, progress: startedWords(firstDay, today), met: false };
  }
  const progress = targetProgress({
    target: node.target,
    checkinDays: checkinDays.get(node.target.tracker.id) ?? [],
    today,
    activeSpans: nodeSpans,
  });
  return { ...card, progress: `${node.target.tracker.label}: ${progressWords(progress)}`, met: progress.met };
}

/** One button per tracker the active nodes count, in the order of the nodes, each once. */
function checkInButtons(activeNodes: readonly PlayNode[], today: string, checkinDays: Map<number, string[]>): CheckInButton[] {
  const buttons: CheckInButton[] = [];
  for (const node of activeNodes) {
    if (node.target === null) continue;
    const { id, label } = node.target.tracker;
    if (buttons.some((button) => button.trackerId === id)) continue;
    buttons.push({ trackerId: id, label, inToday: (checkinDays.get(id) ?? []).includes(today) });
  }
  return buttons;
}

function startCard(node: PlayNode): StartCard {
  return { id: node.id, title: node.title, branchName: node.branch.name, xp: xpOnFinish(node), shelved: node.state === "shelved" };
}

/** "Finished: <title>. +<XP> XP", or with no XP in an effort or undecided area. Null unless the node is done. */
async function loadFinished(db: D1Database, nodeId: number | null, nodes: readonly PlayNode[]): Promise<Finished | null> {
  if (nodeId === null) return null;
  const found = await getFinishedNode(db, nodeId);
  if (found === null) return null;
  const { node, earned, levels } = found;
  const xp = xpShown(earned, node.area.mode);
  const line = xp === null ? `Finished: ${node.title}.` : `Finished: ${node.title}. +${String(xp)} XP`;
  // The level finishing it unlocked, while it's still there to start.
  const after = nextLevel(levels, node.position);
  const next = after?.state === "available" ? nodes.find((candidate) => candidate.id === after.id) : undefined;
  return { line, next: next === undefined ? null : startCard(next) };
}

/** Everything on the home screen. `finishedId` comes from `?finished=` after a finish. */
export async function loadHome(db: D1Database, today: string, finishedId: number | null): Promise<HomeData> {
  const [amounts, nodes, branchesExist] = await Promise.all([listXpAmounts(db), listPlayNodes(db), hasBranches(db)]);
  const activeNodes = nodes.filter((node) => node.state === "active");
  const trackerIds = activeNodes.flatMap((node) => (node.target === null ? [] : [node.target.tracker.id]));
  const [spans, checkinDays, finished] = await Promise.all([
    listActiveSpans(
      db,
      activeNodes.map((node) => node.id),
    ),
    listCheckinDays(db, trackerIds),
    loadFinished(db, finishedId, nodes),
  ]);

  const available: AreaGroup[] = [];
  for (const node of nodes) {
    if (node.state !== "available" && node.state !== "shelved") continue;
    // The next level shows under the finished line, so it isn't listed twice.
    if (node.id === finished?.next?.id) continue;
    const last = available.at(-1);
    // listPlayNodes orders by area, so one area's nodes come together.
    if (last !== undefined && last.areaName === node.area.name) last.nodes.push(startCard(node));
    else available.push({ areaName: node.area.name, nodes: [startCard(node)] });
  }

  return {
    level: levelProgress(totalXp(amounts)),
    finished,
    checkIns: checkInButtons(activeNodes, today, checkinDays),
    active: activeNodes.map((node) => activeCard(node, today, spans, checkinDays)),
    available,
    hasBranches: branchesExist,
  };
}
