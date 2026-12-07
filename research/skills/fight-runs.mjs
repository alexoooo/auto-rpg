/**
 * **What each run of a skill traded in fights**, read from the forks a fight reading is of
 * (`fork-bank.mjs --skill`, each fork's `picks` and `blows`), beside the runs it stands in for.
 * A fight reading's gap is over whole forks, and a skill run in a third of them, once, moves it
 * little whatever its run does: the head punch's training moved its drill by a fifth of a bar a
 * second on every level and its gap by 0.0008 ± 0.0014, and the forks said why only once each
 * throw was read, dealt 0.0315 → 0.0362 a throw against the trunk punch's 0.050 beside it.
 */

import { createHash } from "node:crypto";

/** The share of a fork's horizon a run is read over from its pick; a run begun later than that before the fork's end is not read, what it does not having come. */
export const SPAN = 1 / 3;

/**
 * Whether an Option named `name` is `skill`'s own: its name begins with the skill's, or with the
 * skill said alone, as a body holding one variation of it says it (`strikeSkills`,
 * `src/minds/option/options/strike-kinds.ts`: `low-kick/front`'s Option is "low-kick foot.right",
 * and every reading of the low kick's runs was of none). A walk to its window names it later, and is
 * no run of it.
 */
export const ownRun = (skill, name) => ownWords(skill).includes(name.split(" ")[0]);
/** The first words of the names `skill`'s own Options go by (`ownRun`). */
export const ownWords = (skill) => [skill, skill.split("/")[0]];

/**
 * **The runs of `skill`'s kind in `lines`' forks** (a fight reading's, `horizon` s each), holding it
 * (`held`, the forks of the Mind given it) and not (`without`), by Option (its name's first word,
 * the skill it runs): every pick of a kind `skill`'s own Options are picked as (a strike's, where
 * it is a strike), so the skill is read beside what the Mind runs in its place. Of each: how many
 * were begun (`begun`), how many with a span of the horizon left (`whole`, `SPAN`), and over
 * those, summed, the life the limb its name names struck off the foe in that span (`dealt`; all
 * its side's where it names none), the life its side took (`taken`), their squares (`dealt2`,
 * `net2`, for the errors of the means), and where that limb first struck (`first`, by place:
 * [runs, life dealt in them]; "nothing" where it struck nothing). Sums, so readings add up; the
 * skill named with them (`skill`), so they are said without it.
 */
export function runsOf(lines, skill, horizon) {
  const forks = lines.flatMap((line) => [["held", line.free ?? []], ["without", line.without ?? []]]
    .flatMap(([which, all]) => all.filter((fork) => fork.picks && fork.blows).map((fork) => ({ which, side: line.side, fork }))));
  const kinds = new Set(forks.flatMap(({ which, fork }) => which === "held" ? fork.picks.filter(([, , name]) => ownRun(skill, name)).map(([, kind]) => kind) : []));
  const limbs = [...new Set(forks.flatMap(({ fork }) => fork.blows.map(([, , , by]) => by)))];
  const span = horizon * SPAN, runs = { skill, held: {}, without: {} };
  for (const { which, side, fork } of forks) for (const [t, kind, name] of fork.picks) {
    if (!kinds.has(kind)) continue;
    const one = runs[which][name.split(" ")[0]] ??= { begun: 0, whole: 0, dealt: 0, taken: 0, dealt2: 0, net2: 0, first: {} };
    one.begun++;
    if (t + span > horizon) continue;
    const named = limbs.filter((limb) => name.includes(limb));
    let dealt = 0, taken = 0, first = null;
    for (const [at, struck, place, by, life] of fork.blows) {
      if (at < t || at >= t + span) continue;
      if (struck === side) taken += life;
      else if (!named.length || named.includes(by)) { first ??= place; dealt += life; }
    }
    one.whole++; one.dealt += dealt; one.taken += taken; one.dealt2 += dealt ** 2; one.net2 += (dealt - taken) ** 2;
    const at = one.first[first ?? "nothing"] ??= [0, 0];
    at[0]++; at[1] += dealt;
  }
  return rounded(runs);
}

/**
 * **The first run of `skill` in each fork holding it**, of `lines`' forks (`horizon` s each): the life
 * its side dealt less the life it took over a span of the horizon from its pick (`SPAN`; one begun
 * later than that from the fork's end is not read), named by its state, its trial and every pick
 * up to it. A fork is the same fight under any code until the skill first runs, so two codes'
 * runs of one name are one moment of a real fight played both ways, and set side by side
 * (`pairedOver`, `hub/fights.mjs`) they read a change to the skill as its fights do, without the forks
 * it never ran in: of the head punch's 3872 forks it ran in 1384, and over the second from each
 * throw the arm that won it read +0.0076 ± 0.0030 where the whole forks read +0.0029 ± 0.0013, the
 * training that did nothing 0.4 errors where they read 0.5. A change that moves when the skill
 * is run moves the names, and is read by its whole forks alone. A fork played on no further than
 * a span past its first run (`fork-bank.mjs --moments`) reads the same as the whole of it.
 */
export function firstRunsOf(lines, skill, horizon) {
  const span = horizon * SPAN, runs = {};
  for (const line of lines) for (const fork of line.free ?? []) {
    const first = firstRunOf(fork, skill, horizon);
    if (!first) continue;
    const { at, t } = first;
    const moment = createHash("sha256").update(JSON.stringify(fork.picks.slice(0, at + 1))).digest("hex").slice(0, 8);
    runs[`${line.file} ${fork.trial} ${moment}`] = rounded(fork.blows.reduce((net, [when, struck, , , life]) => when < t || when >= t + span ? net : net + (struck === line.side ? -life : life), 0));
  }
  return runs;
}

/** Where `fork` (a fight reading's, `horizon` s) first runs `skill` with a span of the horizon left: its place among the fork's picks (`at`) and when, s from the fork (`t`); null where it does not. */
export function firstRunOf(fork, skill, horizon) {
  const at = fork.picks && fork.blows ? fork.picks.findIndex(([, , name]) => ownRun(skill, name)) : -1, t = fork.picks?.[at]?.[0];
  return at < 0 || t + horizon * SPAN > horizon ? null : { at, t };
}

const rounded = (x) => typeof x === "string" ? x : typeof x === "number" ? Math.round(x * 1e6) / 1e6 : Array.isArray(x) ? x.map(rounded) : Object.fromEntries(Object.entries(x).map(([key, value]) => [key, rounded(value)]));

/** Readings' runs as one (`runsOf`'s, each a tree of sums): every sum added. */
export function addedRuns(all) {
  const add = (a, b) => a === undefined || typeof b === "string" ? b : typeof b === "number" ? a + b : Array.isArray(b) ? b.map((x, k) => add(a[k], x)) : Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((key) => [key, b[key] === undefined ? a[key] : add(a[key], b[key])]));
  return all.length ? rounded(all.reduce(add)) : undefined;
}

/**
 * **A reading's runs in words** (`runsOf`, its skill's first): for the skill and the most-run
 * Options beside it, holding it and not, how many whole runs, the life a run dealt and took and
 * its net with their errors (bars), and the places its limb first struck most, a body's two sides
 * as one. Nothing where no run of the skill was whole.
 */
export function runsText(runs) {
  const skill = runs?.skill, own = Object.entries(runs?.held ?? {}).find(([option]) => ownRun(skill, option));
  if (!own?.[1].whole) return "";
  const said = ([option, r]) => {
    const n = r.whole, mean = (sum) => sum / n, se = (squares, m) => Math.sqrt(Math.max(0, squares / n - m ** 2) / Math.max(1, n - 1)), net = mean(r.dealt - r.taken);
    const places = {};
    for (const [place, [count, life]] of Object.entries(r.first)) { const at = places[place.replace(/\.(left|right)$/, "")] ??= [0, 0]; at[0] += count; at[1] += life; }
    const first = Object.entries(places).sort((a, b) => b[1][0] - a[1][0]).slice(0, 4).map(([place, [count, life]]) => `${place} ${Math.round(count / n * 100)}%${life ? ` (${(life / count).toFixed(3)})` : ""}`).join(", ");
    return `${option}, ${n} of ${r.begun} begun: dealt ${mean(r.dealt).toFixed(4)} ± ${se(r.dealt2, mean(r.dealt)).toFixed(4)}, took ${mean(r.taken).toFixed(4)}, net ${net >= 0 ? "+" : ""}${net.toFixed(4)} ± ${se(r.net2, net).toFixed(4)}, first on ${first}`;
  };
  const most = (of, n) => Object.entries(of ?? {}).filter(([option, r]) => !ownRun(skill, option) && r.whole).sort((a, b) => b[1].whole - a[1].whole).slice(0, n);
  return `a run with a third of the fork left, what its limb dealt and its side took in that third: holding it, ${[own, ...most(runs.held, 2)].map(said).join("; ")}`
    + (most(runs.without, 1).length ? `; without it, ${most(runs.without, 1).map(said).join("; ")}` : "");
}
