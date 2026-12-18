/** A skill task's repeated damaging strikes, read only from saved bouts (`GET /tasks/<id>/repeats`). */
import { gapsOf } from "./bout.mjs";

/** Each spell the foe lay, split wherever the striker lay too. Both use the hub's `lay` rule
 * (`UP`, hub/lapses.mjs), so a rise lasting less than 1.5 s continues the same spell. */
function openings(own, foe) {
  const spells = [];
  for (const [start, to] of foe.lay) {
    let from = start;
    for (const [fell, rose] of own.lay) {
      if (fell >= to) break;
      if (from < fell) spells.push([from, fell]);
      from = Math.max(from, rose);
    }
    if (from < to) spells.push([from, to]);
  }
  return spells;
}

/** First wound from each action's own limb during the named stage in commit. The two sides'
 * touches are the same blows in the same order. Read the loss on the foe, up to the next
 * stage or ending, including the last touch of a strike still running at the verdict. */
function hitsOf(own, foe, action, stage) {
  const hits = [];
  for (const [id, name, limb, , changes, ending] of own.strikePhases) {
    if (name !== action) continue;
    for (const [i, [, from, phase, did]] of changes.entries()) {
      if (phase !== "commit" || did !== stage) continue;
      const to = changes[i + 1]?.[1] ?? ending?.[1] ?? foe.touches.length;
      const hit = foe.touches.slice(from, to).find(([, , , other, life]) => other === limb && life > 0);
      if (!hit) continue;
      hits.push({ id, time: hit[0] });
      break;
    }
  }
  return hits.sort((a, b) => a.time - b.time);
}

/** The newest undithered main-tree play of the two fighters, at `commit` where given.
 * Every gap needs both sides. Without a minimum, or without openings to judge, no verdict. */
export function repeatsOf(store, id, { fighter, against, stage, commit, gaps, minimum, within }) {
  const requested = gaps?.split(",").map(Number);
  const limit = within === undefined ? null : Number(within), target = minimum === undefined ? null : Number(minimum);
  if (!fighter || !against || !stage?.trim() || commit !== undefined && !/^[0-9a-f]{7,40}$/.test(commit)
    || requested?.some(g => !Number.isFinite(g) || g <= 0)
    || target !== null && !(Number.isSafeInteger(target) && target > 0)
    || limit !== null && !(Number.isFinite(limit) && limit > 0))
    return { error: "Give fighter, against and stage, optionally commit, comma-separated gaps, minimum pairs and within seconds between hits" };
  const facts = store.facts(), task = facts.find(e => e.type === "skill-task" && e.task === id);
  const play = facts.findLast(e => e.type === "lapses" && e.fighter === fighter && e.opponents.includes(against)
    && !e.tree && !e.changed?.length && !e.dither && (!commit || e.commit.startsWith(commit)));
  const source = { task: id, fighter, against, stage, commit: play?.commit ?? commit, at: play?.at };
  const unavailable = reason => ({ ...source, met: null, unavailable: reason });
  if (!play) return unavailable("No matching main-tree play of these fighters");
  const who = play.configurations?.[fighter];
  if (!task || who?.body !== task.body || !who.skills?.includes(task.variation)) return unavailable("The fighter must hold the task's variation on its body");
  const action = task.variation.split("/")[0], starts = requested ?? gapsOf(play.starts);
  const bouts = (store.boutsOf(play) ?? []).filter(b => b.opponent === against && starts.includes(b.gap));
  if (!starts.length || starts.some(g => [true, false].some(left => !bouts.some(b => b.gap === g && b.left === left))))
    return unavailable("Both sides of each requested gap are needed");
  const rows = repeatRows(bouts, action, stage);
  if (!rows) return unavailable("Each bout needs strike phases, down spells and paired touches");
  const hit = rows.filter(r => r.first).length, pairs = rows.filter(r => r.second);
  const counted = pairs.filter(r => limit === null || r.between <= limit).length;
  return { ...source, action, bouts: bouts.length, openings: rows.length, hit, unhit: rows.length - hit,
    firstAtWin: rows.filter(r => r.firstAtWin).length, pairs: pairs.length, within: limit, counted, minimum: target,
    met: rows.length && target !== null ? counted >= target : null, rows };
}

/** Each opening of the bouts, or null where one did not keep what it takes to read it. */
export function repeatRows(bouts, action, stage) {
  const rows = [];
  for (const { left, gap, time, outcome, lapses } of bouts) {
    const [own, foe] = lapses ?? [];
    if (!own?.strikePhases || !own.lay || !foe?.lay || !foe.touches || own.touches?.length !== foe.touches.length)
      return null;
    const hits = hitsOf(own, foe, action, stage);
    for (const [from, to] of openings(own, foe)) {
      const [first, second] = hits.filter(h => h.time >= from && (h.time < to || to === time && h.time === time));
      const between = second ? Math.round((second.time - first.time) * 100) / 100 : null;
      rows.push({ gap, left, from, to, first: first ?? null, second: second ?? null, between,
        firstAtWin: outcome === "won" && first?.time === time });
    }
  }
  return rows;
}
