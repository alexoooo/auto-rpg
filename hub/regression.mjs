/** An installed strike's fall repair. The same holder and opponent play the same starts,
 * on each side, once before the repair and again on committed main. Reads saved bouts only. */
import { isDeepStrictEqual } from "node:util";
import { gameCommit } from "../research/minds/record.mjs";
import { skillTasks } from "../src/app/hub/skill-task.ts";
import { gapsOf } from "./bout.mjs";
import { fighterId } from "./fighter.mjs";
import { pairedMean, SCORE, untouchedOf } from "./finish.mjs";
import { repeatRows } from "./repeats.mjs";

const matches = (e, r) => e.type === "lapses" && e.fighter === r.fighter && e.opponents.includes(r.against)
  && e.starts === r.starts && !e.tree && !e.changed?.length && !e.dither;

/** Read in gap and side order. Count a repeat once per bout even with several openings. */
function sample(store, task, r, play) {
  const { fighter, against, starts, stage } = r, configs = play.configurations;
  if (![fighter, against].every(id => configs?.[id] && fighterId(configs[id]) === id)
    || configs[fighter].body !== task.body || !configs[fighter].skills?.includes(task.variation))
    return { error: "Both recorded fighters and the installed variation on its holder are required" };
  const rows = store.boutsOf(play)?.filter(b => b.opponent === against) ?? [];
  if (rows.length !== starts * 2) return { error: "Each start needs both sides" };
  const bouts = gapsOf(starts).flatMap(g => [true, false].map(left => rows.find(b => b.gap === g && b.left === left)));
  if (new Set(bouts).size !== rows.length || bouts.some(b => !Array.isArray(b?.lapses?.[0]?.falls) || !Object.hasOwn(SCORE, b.outcome)))
    return { error: "Missing or duplicate starts, falls or outcomes" };
  const action = task.variation.split("/")[0], openings = repeatRows(bouts, action, stage);
  if (!openings) return { error: "Each bout needs strike phases, down spells and paired touches" };
  const repeats = bouts.map(b => Number(openings.some(o => o.gap === b.gap && o.left === b.left && o.second)));
  return { repeats, score: bouts.map(b => SCORE[b.outcome]),
    summary: { commit: play.commit, at: play.at, untouched: untouchedOf(task.maxUntouched, bouts),
      wins: bouts.filter(b => b.outcome === "won").length, draws: bouts.filter(b => b.outcome === "drawn").length,
      repeats: repeats.filter(Boolean).length } };
}

/** Fix the reference before changing the game. A previous ordinary task must have installed it. */
export function pinRegression(store, played, task, request, at) {
  const { by, fighter, against, starts, stage, note, commit } = request;
  if (by !== "owner" || typeof note !== "string" || !note.trim()) return { error: "Give the owner's approval in note, by owner" };
  if (!fighter || !against || typeof stage !== "string" || !stage.trim() || !Number.isSafeInteger(starts) || starts < 2 || !/^[0-9a-f]{7,40}$/.test(commit))
    return { error: "Give fighter, against, stage, starts (at least two) and the baseline commit" };
  if (task.maxUntouched === undefined || task.bar || task.feet || task.trade !== undefined)
    return { error: "A fall repair needs maxUntouched and no other install conditions" };
  const facts = store.facts();
  if (!skillTasks(facts).some(s => s.closed && s.task.body === task.body && s.task.variation === task.variation
    && !s.task.regression && s.facts.findLast(e => e.type === "closed")?.met))
    return { error: "No completed installation of this variation on this body" };
  const play = facts.findLast(e => matches(e, request) && e.commit.startsWith(commit));
  if (!play || play.code !== played.codeKey(play.commit) || play.code !== played.codeKey())
    return { error: "The baseline needs clean main bouts of the committed game before the fix" };
  const before = sample(store, task, request, play);
  if (!before.summary?.repeats) return { error: before.error ?? "The baseline has no bouts with repeat hits at this stage" };
  return { type: "regression", task: task.task, by, at, note: note.trim(), fighter, against, starts, stage,
    commit: play.commit, baselineAt: play.at };
}

function change(before, after) {
  const d = pairedMean(after.map((n, i) => n - before[i]));
  return { ...d, met: d.se !== null && d.mean >= -2 * d.se };
}

/** The same reading for GET and close. A missing play or look can never yield a pass. */
export function readRegression(store, played, repo, s) {
  if (s.closed) return s.facts.findLast(e => e.type === "closed").regression;
  const { task } = s, r = task.regression, facts = store.facts(), reasons = [];
  const base = facts.find(e => matches(e, r) && e.at === r.baselineAt && e.commit === r.commit);
  if (!base) return { met: false, reasons: ["Missing baseline play"] };
  const a = sample(store, task, r, base);
  if (!a.summary?.repeats) return { met: false, reasons: [a.error ?? "Missing baseline repeats"] };
  const before = a.summary, code = played.codeKey();
  if (code === base.code || gameCommit() === gameCommit(base.commit)) reasons.push("Commit a change to the game");
  if (played.worktreeKey() !== code || repo.worktreeKey() !== repo.codeKey()) reasons.push("Uncommitted game or measurement changes");
  const look = s.baseline?.look, verdict = s.facts.findLast(e => e.type === "verdict" && e.look === look);
  if (s.pending || !look || s.baseline.code !== repo.codeKey() || !(verdict?.looks || verdict?.motion))
    reasons.push("The current measured look needs a positive motion verdict");
  const play = facts.findLast(e => matches(e, r) && e.at > r.at && e.code === code);
  if (!play || play.code !== played.codeKey(play.commit))
    return { met: false, before, reasons: [...reasons, "Missing clean main bouts on the current committed code"] };
  if (![r.fighter, r.against].every(id => isDeepStrictEqual(base.configurations[id], play.configurations?.[id])))
    return { met: false, before, reasons: [...reasons, "A fighter changed"] };
  const b = sample(store, task, r, play);
  if (b.error) return { met: false, before, reasons: [...reasons, b.error] };
  const after = b.summary, score = change(a.score, b.score), repeats = change(a.repeats, b.repeats);
  if (!after.untouched.met) reasons.push("Above the task's untouched fall limit");
  if (after.untouched.falls >= before.untouched.falls) reasons.push("Untouched falls did not decrease");
  if (!score.met) reasons.push("Score fell by more than two paired standard errors");
  if (!after.repeats || !repeats.met) reasons.push("Repeat-hit bouts disappeared or fell by more than two paired standard errors");
  return { met: !reasons.length, reasons, before, after, score, repeats };
}
