/**
 * **What each run of a skill traded in fights**, read from the forks a fight reading is of
 * (`fork-bank.mjs --skill`, each fork's `picks` and `blows`), beside the runs it stands in for.
 * A fight reading's gap is over whole forks, and a skill run in a third of them, once, moves it
 * little whatever its run does: the head punch's training moved its drill by a fifth of a bar a
 * second on every level and its gap by 0.0008 ± 0.0014, and the forks said why only once each
 * throw was read, dealt 0.0315 → 0.0362 a throw against the trunk punch's 0.050 beside it.
 */

/**
 * The seconds a run is read over from its pick; a run begun later than that before the fork's end
 * is not read, what it does not having come. A second: over the head punch's saved forks a change
 * read as far past its error over the second from a throw as over two (the arm that won it 0.08
 * of a throw's spread at each, an earlier gain 0.14 and 0.08), and a second is a third less to
 * play (2026-12-07).
 */
export const SPAN = 1;

/**
 * Whether an Option named `name` is `skill`'s own: its name begins with the skill's, or with the
 * skill said alone, as a body holding one variation of it says it (`strikeSkills`,
 * `src/minds/option/options/strike-kinds.ts`: `low-kick/front`'s Option is "low-kick foot.right",
 * and every reading of the low kick's runs was of none). A walk to its window names it later, and is
 * no run of it.
 */
export const ownRun = (skill, name) => ownWords(skill).includes(name.split(" ")[0]);
/** The first words of the names `skill`'s own Options go by (`ownRun`). */
const ownWords = (skill) => [skill, skill.split("/")[0]];

/**
 * **The runs of `skill`'s kind in `lines`' forks** (a fight reading's, `horizon` s each), holding it
 * (`held`, the forks of the Mind given it) and not (`without`), by Option (its name's first word,
 * the skill it runs): every pick of a kind `skill`'s own Options are picked as (a strike's, where
 * it is a strike), so the skill is read beside what the Mind runs in its place. Of each: how many
 * were begun (`begun`), how many with a span of the fork left (`whole`, `SPAN`), and over
 * those, summed, the life the limb its name names struck off the foe in that span (`dealt`; all
 * its side's where it names none), the life its side took (`taken`), their squares (`dealt2`,
 * `net2`, for the errors of the means), and where that limb first struck (`first`, by place:
 * [runs, life dealt in them]; "nothing" where it struck nothing). Sums, so readings add up; the
 * skill named with them (`skill`), so they are said without it.
 */
/**
 * What a run begun `t` s into `fork` traded in its span (`SPAN`): the life the limbs `named`
 * struck off the foe (all its side's where none is named, `dealt`), the life its `side` took
 * (`taken`), where those limbs first struck (`first`; null where they struck nothing), and the
 * place that took most of that life, a body's two sides as one (`most`; null where they took none).
 */
function runOf(fork, side, t, named) {
  let dealt = 0, taken = 0, first = null;
  const at = {};
  for (const [when, struck, place, by, life] of fork.blows) {
    if (when < t || when >= t + SPAN) continue;
    if (struck === side) taken += life;
    else if (!named.length || named.includes(by)) { first ??= place; dealt += life; at[sideless(place)] = (at[sideless(place)] ?? 0) + life; }
  }
  return { dealt, taken, first, most: Object.entries(at).filter(([, life]) => life > 0).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null };
}
/** A place struck, a body's two sides as one. */
const sideless = (place) => place.replace(/\.(left|right)$/, "");
/** Every limb that struck in `forks`. */
const limbsOf = (forks) => [...new Set(forks.flatMap((fork) => fork.blows.map(([, , , by]) => by)))];

export function runsOf(lines, skill, horizon) {
  const forks = lines.flatMap((line) => [["held", line.free ?? []], ["without", line.without ?? []]]
    .flatMap(([which, all]) => all.filter((fork) => fork.picks && fork.blows).map((fork) => ({ which, side: line.side, fork }))));
  const kinds = new Set(forks.flatMap(({ which, fork }) => which === "held" ? fork.picks.filter(([, , name]) => ownRun(skill, name)).map(([, kind]) => kind) : []));
  const limbs = limbsOf(forks.map(({ fork }) => fork)), span = SPAN, runs = { skill, held: {}, without: {} };
  for (const { which, side, fork } of forks) for (const [t, kind, name] of fork.picks) {
    if (!kinds.has(kind)) continue;
    const one = runs[which][name.split(" ")[0]] ??= { begun: 0, whole: 0, dealt: 0, taken: 0, dealt2: 0, net2: 0, first: {} };
    one.begun++;
    if (t + span > horizon) continue;
    const { dealt, taken, first } = runOf(fork, side, t, limbs.filter((limb) => name.includes(limb)));
    one.whole++; one.dealt += dealt; one.taken += taken; one.dealt2 += dealt ** 2; one.net2 += (dealt - taken) ** 2;
    const at = one.first[first ?? "nothing"] ??= [0, 0];
    at[0]++; at[1] += dealt;
  }
  return rounded(runs);
}

/**
 * **What each fork holding `skill` traded where the skill was first run**, of `lines`' forks
 * (`horizon` s each): the life its side dealt less the life it took over a span (`SPAN`) from the
 * first run of the skill in the same fork of `beside`, the reading a change is set beside (its
 * baseline's; the lines' own where none is given), named by its state and its trial. A fork is
 * one state under one nudge, so two codes' values of one name are one stretch of one real fight,
 * from the moment the baseline's Mind chose to run the skill, played both ways: whatever the
 * other code does there, the skill run the same, run at another time or not run. Set side by side
 * (`pairedOver`, `hub/fights.mjs`) they read a change to the skill as its fights do, without the
 * forks it never ran in: of the head punch's 3872 forks it ran in 1384, and over the second from
 * each throw the arm that won it read +0.0076 ± 0.0030 where the whole forks read +0.0029 ±
 * 0.0013, the training that did nothing 0.4 errors where they read 0.5. A moment was first named
 * by every pick before its run too, the same fight to the pick; a change that moved when the
 * skill is run then set few side by side (an earlier gain 546 of 926, +0.0130 ± 0.0039, where the
 * baseline's window in every fork reads +0.0115 ± 0.0034 and the 380 that moved alone +0.0094 ±
 * 0.0062; the head punch's lean 410 of 2070, ± 0.007, 2026-12-07). A fork played on no further
 * than its window's end (`fork-bank.mjs --moments`) reads the same as the whole of it.
 */
export function firstRunsOf(lines, skill, horizon, beside = lines) {
  const from = new Map(beside.flatMap((line) => (line.free ?? []).flatMap((fork) => { const first = firstRunOf(fork, skill, horizon); return first ? [[`${line.file} ${fork.trial}`, first.t]] : []; })));
  const runs = {};
  for (const line of lines) for (const fork of line.free ?? []) {
    const name = `${line.file} ${fork.trial}`, t = from.get(name);
    if (t !== undefined && fork.blows) runs[name] = rounded(fork.blows.reduce((net, [when, struck, , , life]) => when < t || when >= t + SPAN ? net : net + (struck === line.side ? -life : life), 0));
  }
  return runs;
}

/**
 * **Where the first runs of `skill` landed, beside those of the reading a change is set beside**
 * (`beside`, its baseline's): over the forks in which both readings first ran the skill at the
 * same moment by the same Option, one throw of one real fight played by both codes, how many
 * (`runs`) and for each reading (`own`, `beside`), summed, the life the limb its name names
 * struck off the foe in the span (`dealt`), the life its side took (`taken`), and by the place
 * that took most of what it dealt, [runs, life dealt in them] (`most`; "nothing" where it dealt
 * none). What a moment's value does not say: over the head punch's saved forks its change that
 * widened its window (`0adeba08e`) took the runs most on the head from 17% to 12% and those on
 * nothing from 21% to 26%, five errors of a share, where a first run's value fell 0.0066, two and
 * a half of its own (2026-12-07). Sums, so readings add up (`addedRuns`).
 */
export function landedOf(lines, skill, horizon, beside) {
  const forks = [...lines, ...beside].flatMap((line) => (line.free ?? []).filter((fork) => fork.picks && fork.blows)), limbs = limbsOf(forks);
  const firsts = (all) => new Map(all.flatMap((line) => (line.free ?? []).flatMap((fork) => { const first = firstRunOf(fork, skill, horizon); return first ? [[`${line.file} ${fork.trial}`, { side: line.side, fork, t: first.t, name: fork.picks[first.at][2] }]] : []; })));
  const was = firsts(beside), sums = () => ({ dealt: 0, taken: 0, most: {} }), landed = { runs: 0, own: sums(), beside: sums() };
  for (const [name, mine] of firsts(lines)) {
    const theirs = was.get(name);
    if (!theirs || theirs.t !== mine.t || theirs.name !== mine.name) continue;
    landed.runs++;
    for (const [into, { side, fork, t, name: option }] of [[landed.own, mine], [landed.beside, theirs]]) {
      const { dealt, taken, most } = runOf(fork, side, t, limbs.filter((limb) => option.includes(limb)));
      into.dealt += dealt; into.taken += taken;
      const at = into.most[most ?? "nothing"] ??= [0, 0];
      at[0]++; at[1] += dealt;
    }
  }
  return rounded(landed);
}

/** Where first runs landed beside their baseline's, in words (`landedOf`): a run's life dealt and taken, each against its baseline's, and the places most of it went, by how many runs. Nothing where no run was shared. */
export function landedText(landed) {
  const n = landed?.runs;
  if (!n) return "";
  const { own, beside } = landed, share = (of, place) => Math.round((of.most[place]?.[0] ?? 0) / n * 100);
  const places = [...new Set([...Object.keys(own.most), ...Object.keys(beside.most)])].sort((a, b) => Math.max(share(own, b), share(beside, b)) - Math.max(share(own, a), share(beside, a))).slice(0, 6);
  return `of ${n} runs begun at its baseline's moment, a run's limb dealt ${(own.dealt / n).toFixed(4)} against ${(beside.dealt / n).toFixed(4)} and its side took ${(own.taken / n).toFixed(4)} against ${(beside.taken / n).toFixed(4)}; most of it on ${places.map((place) => `${place} ${share(own, place)}% against ${share(beside, place)}%`).join(", ")}`;
}

/** Where `fork` (a fight reading's, `horizon` s) first runs `skill` with a span of the fork left: its place among the fork's picks (`at`) and when, s from the fork (`t`); null where it does not. */
export function firstRunOf(fork, skill, horizon) {
  const at = fork.picks && fork.blows ? fork.picks.findIndex(([, , name]) => ownRun(skill, name)) : -1, t = fork.picks?.[at]?.[0];
  return at < 0 || t + SPAN > horizon ? null : { at, t };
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
  return `a run with ${SPAN} s of the fork left, what its limb dealt and its side took in them: holding it, ${[own, ...most(runs.held, 2)].map(said).join("; ")}`
    + (most(runs.without, 1).length ? `; without it, ${most(runs.without, 1).map(said).join("; ")}` : "");
}
