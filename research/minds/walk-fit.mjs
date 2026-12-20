/**
 * **The walk times' fit** (`WalkArrivalTimeFit`, `src/minds/option/predictions/walk-arrival-time.ts`), for the
 * measuring command (`measure.mjs`): of a record's rows, each walk to a strike's window a side took
 * with both bodies standing, read from its roots (`walksOf`), and for each gait boosted regression
 * trees for the seconds from each of its states to its arrival and the speed along its way it
 * arrived at (`fitWalks`), as a walk's model asks them (`walkFeatures`).
 *
 * A walk is the roots of one side, one after another, whose Option taken (`ran`) is a walk to the
 * same strike's window, by any gait; a root that takes nothing new goes on with it. It arrived
 * where the next Option taken is that window's strike, of the same limb; else it was cut, and is
 * not read. Each of its roots that takes a walk again with both standing, where the search weighed
 * the walk taken and kept where it leaves the body (`LINE`'s `x`, `z`; a row played before they
 * were kept has none), is a state of the gait taken there: the way from where the body stands to
 * that spot, the body's and the focus's velocities (`reading`), and the seconds to the arriving
 * root and the body's speed along the state's way there.
 */
import { binned, binsOf, boost } from "./boosted-trees.mjs";
import { scoreOf } from "./score.mjs";
import { forkedFirst } from "./spans.mjs";

/** The trees: as many, as deep, at least so many states a leaf, so shrunk, each on a share of the states. */
const TREES = Object.freeze({ rounds: 200, rate: .05, depth: 4, minLeaf: 40, lambda: 10, subsample: .7, colsample: 1 });

/** A walk Option's name read: its gait (its label, in lower case) and the strike whose window it goes to; null for another Option. */
const walkOf = (name) => { const m = /^(.*?) to (.*?)'s window/.exec(name ?? ""); return m ? { gait: m[1], strike: m[2] } : null; };

/**
 * **The walks' states of a record's `row`**, each `{ gait, x, seconds, speed }` (`WALK_FEATURES`'
 * `x`), by `features(where, velocity, foe, spot)` (`walkFeatures`).
 */
export function walksOf(row, features) {
  const states = [];
  for (const side of ["left", "right"]) {
    let walk = null;
    const close = (end, arrived) => {
      if (arrived) for (const s of walk.states) {
        const [vx, vz] = end.reading.velocity;
        states.push({ gait: s.gait, x: s.x, seconds: end.t - s.t, speed: Math.max(0, vx * s.ux + vz * s.uz) });
      }
      walk = null;
    };
    for (const root of row.roots) {
      if (root.side !== side) continue;
      const name = root.ran ? row.options[root.ran[0]] : walk?.name, going = walkOf(name);
      if (walk && going?.strike !== walk.strike) close(root, !going && !!name && name.startsWith(walk.strike));
      if (!going || !root.ran) continue;
      walk ??= { strike: going.strike, name, states: [] };
      const reading = root.reading, line = root.lines.find((l) => l[0] === root.ran[0] && l[1] === root.ran[1]);
      if (reading.posture !== "standing" || reading.foePosture !== "standing" || !line || line[10] == null) continue;
      const [x, z] = reading.at, [vx, vz] = reading.velocity, [fx, fz] = reading.foeVelocity;
      const read = features({ x, z }, { x: vx, z: vz }, { x: fx, z: fz }, { x: line[10], z: line[11] });
      walk.states.push({ t: root.t, gait: going.gait, ...read });
    }
  }
  return states;
}

/**
 * **The walks of a bank state's forks** (`runsOf`'s state of `fork-bank.mjs`'s rows), each
 * `{ gait, x, seconds, speed }` as `walksOf` gives a record's, by `features` (`walkFeatures`): each
 * fork that took a walk to a strike's window standing and arrived (its Option over, no site left to
 * walk to: the window reached with the limb ready), read from where it was forked: the way from
 * there to the spot its model left it at (its likeliest end's place, as a record's line keeps it),
 * the body's and the foe's velocities there; its seconds, and its speed along that way as it
 * arrived. The foe's posture is not read at a fork's start.
 */
export function forkedWalksOf(line, features) {
  return line.forks.flatMap((fork) => {
    const going = walkOf(fork.name), run = fork.run, spot = fork.predicted?.outcomes.reduce((a, b) => b.chance > a.chance ? b : a);
    if (!going || !fork.chose?.taken || !run?.to || spot?.x == null || run.from?.posture !== "standing" || run.why?.entry !== "no site to walk to") return [];
    const { x, z, vx, vz, foe } = run.from, read = features({ x, z }, { x: vx, z: vz }, { x: foe.vx, z: foe.vz }, { x: spot.x, z: spot.z });
    return [{ gait: going.gait, x: read.x, seconds: run.seconds, speed: Math.max(0, run.to.vx * read.ux + run.to.vz * read.uz) }];
  });
}


/**
 * **Fit each gait** to `forked` (`forkedWalksOf`), each `{ gait, x, seconds, speed, held, weight }`,
 * and of `recorded` (`walksOf`, as `forked` are) those outside the span the gait's own forks not
 * held out cover, where the forks have none. A fork holds its walk to its end, so it times every
 * walk it took; the record times only the walks the Mind held until they arrived, the slower let
 * go for another at a look before: read alone, the walks it prices are timed short (at a bank of
 * the man's mirror, walks held to their window ran 1.70 s where they were priced 0.65 s). Says
 * each gait's held-out errors through `say`, seconds and speed, beside the mean's; gives the gaits'
 * models as the asset keeps them, each with the span of each feature its states fitted cover
 * (`over`), and the counts, the forks among them.
 */
export function fitWalks(recorded, featureCount, say = console.log, forked = []) {
  const gaits = {}, F = featureCount, { states, beyond } = forkedFirst(recorded, forked, F, gaitOf);
  let fitted = 0, held = 0;
  for (const gait of [...new Set(states.map((s) => s.gait))].sort()) {
    const forks = forked.filter((s) => s.gait === gait).length, recordedBeyond = beyond.filter((s) => s.gait === gait).length;
    say(`${gait}: ${forks} forked walks, ${recordedBeyond} of the record's beyond their span`);
    const of = states.filter((s) => s.gait === gait), n = of.length, X = new Float64Array(n * F), weight = Float64Array.from(of, (s) => s.weight);
    of.forEach((s, i) => X.set(s.x, i * F));
    const train = [], test = [];
    of.forEach((s, i) => (s.held ? test : train).push(i));
    if (train.length < 2 * TREES.minLeaf || test.length === 0) { say(`${gait}: ${train.length} states fitted and ${test.length} held out, too few: not fitted`); continue; }
    const edges = binsOf(X, n, F), B = binned(X, n, F, edges);
    const trees = (y) => {
      let sum = 0, mass = 0; for (const i of train) { sum += weight[i] * y[i]; mass += weight[i]; }
      const base = sum / mass, model = boost(B, F, edges, n, train, (pred, g, h) => { for (const i of train) { g[i] = weight[i] * (pred[i] - y[i]); h[i] = weight[i]; } }, { ...TREES, base });
      return { base, trees: model.trees, pred: model.pred };
    };
    const secondsY = Float64Array.from(of, (s) => s.seconds), speedY = Float64Array.from(of, (s) => s.speed), seconds = trees(secondsY), speed = trees(speedY);
    say(`${gait}: ${train.length} states fitted, ${test.length} held out; held out, seconds ${errors(test, seconds.pred, secondsY)} (the mean's ${errors(test, test.map(() => seconds.base), secondsY, true)}), speed ${errors(test, speed.pred, speedY)}, m/s`);
    const over = Array.from({ length: F }, (_, f) => train.reduce(([lo, hi], i) => [Math.min(lo, X[i * F + f]), Math.max(hi, X[i * F + f])], [Infinity, -Infinity]));
    gaits[gait] = { over, seconds: { base: seconds.base, trees: seconds.trees }, speed: { base: speed.base, trees: speed.trees } };
    fitted += train.length; held += test.length;
  }
  return { gaits, fitted, held, forks: forked.length, recorded: beyond.length };
}

/** A walk's gait, the group `forkedFirst` reads it by. */
export const gaitOf = (walk) => walk.gait;

/**
 * **What walk times already made read of `states` held out** (`gaits`, as an asset keeps them;
 * `at(trees, x)` reads one, `treesAt`): each gait's errors, said through `say` as `fitWalks` says its own.
 * It gives its `score` (`scoreOf`): its seconds' distance from the walks', summed, against a
 * constant's, each gait's held-out mean (a gait it holds none of read as that); and the walks it
 * read (`rows`).
 */
export function readWalks(gaits, states, at, say = console.log) {
  let model = 0, naive = 0, rows = 0;
  for (const gait of [...new Set(states.map((s) => s.gait))].sort()) {
    const of = states.filter((s) => s.gait === gait && s.held), made = gaits[gait];
    if (!of.length) { say(`${gait}: none held out`); continue; }
    const mean = of.reduce((sum, s) => sum + s.seconds, 0) / of.length;
    rows += of.length;
    for (const s of of) { model += Math.abs((made ? at(made.seconds, s.x) : mean) - s.seconds); naive += Math.abs(mean - s.seconds); }
    if (!made) { say(`${gait}: not in the asset in place`); continue; }
    const idx = of.map((_, i) => i);
    say(`${gait}: ${of.length} held out; seconds ${errors(idx, of.map((s) => at(made.seconds, s.x)), of.map((s) => s.seconds))}, speed ${errors(idx, of.map((s) => at(made.speed, s.x)), of.map((s) => s.speed))}, m/s`);
  }
  return { score: scoreOf(model, naive), rows };
}

/**
 * The mean and the median of `pred`'s distance from `y` over the states `idx`, and how far its mean
 * is off theirs, as words; `aligned` where `pred` is by place in `idx`. A walk is priced by its
 * mean time, which a skewed spread puts above most walks: a reading of the median would beat it by
 * its distances, the mean's offset tells which prices it right.
 */
function errors(idx, pred, y, aligned = false) {
  const d = idx.map((i, k) => (aligned ? pred[k] : pred[i]) - y[i]), e = d.map(Math.abs).sort((a, b) => a - b);
  return `mean ${(e.reduce((s, x) => s + x, 0) / e.length).toFixed(3)}, median ${e[e.length >> 1].toFixed(3)}, off ${(d.reduce((s, x) => s + x, 0) / d.length).toFixed(3)}`;
}
