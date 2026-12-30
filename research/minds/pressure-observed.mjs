/** Whole fights, kept apart by the split assigned before play. */
import { binned, binsOf, weightedSquared } from "./boosted-trees.mjs";
import { losses, OBSERVED_FEATURES, observedFeatures } from "../../src/minds/option/predictions/exchange/observed.ts";
import { carriedItem } from "../../src/core/bodies/items/carried.ts";
import { SIDES } from "../../src/core/bodies/bilateral.ts";
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

/** `body` as numbers with the type of each item it holds: an older recording has none, and names what `entrant` held in each hand. */
function withTypes(body, entrant) {
  if (!body.held) return body;
  const loadout = entrant.split("/")[2].split(",");
  return { ...body, held: Object.fromEntries(Object.entries(body.held).map(([segment, item]) =>
    [segment, { type: carriedItem(loadout[SIDES.findIndex((side) => segment.endsWith(`.${side}`))]).type, ...item }])) };
}

function read(directory, ids) {
  const groups = { train: [], test: [] };
  const seen = new Map();
  for (const id of ids) {
    const { split, bouts } = JSON.parse(gunzipSync(readFileSync(`${directory}/${id}.json.gz`)));
    if (!Object.hasOwn(groups, split)) throw new Error("Only development fights can train or tune the model");
    for (const bout of bouts) {
      const { pair, gap, left, seed } = bout.result;
      const key = JSON.stringify([left ? pair : [...pair].reverse(), gap, seed]);
      // The two seats of a mirror observe the same physical fight. Cluster them together.
      if (seen.has(key) && (seen.get(key).split !== split || seen.get(key).left === null || seen.get(key).left === left))
        throw new Error("Repeated bout " + key);
      if (seen.has(key)) seen.get(key).left = null;
      else seen.set(key, { split, left });
      bout.cluster = key;
      groups[split].push(bout);
    }
  }
  if (!groups.train.length || !groups.test.length) throw new Error("Both train and test records are required");
  return groups;
}

function label(bout, horizons) {
  const { result, lives, rows, cluster } = bout;
  const struck = withTypes(bout.struck, result.pair[0]), striker = withTypes(bout.striker, result.pair[1]);
  let lifeIndex = 0;
  return rows.map((row, i) => {
    while (lives[lifeIndex + 1]?.[0] <= row.t) lifeIndex++;
    const after = seconds => {
      if (row.t + seconds > result.time && result.ending === "drained") return null;
      let j = lifeIndex;
      while (lives[j + 1]?.[0] <= row.t + seconds) j++;
      return row.life - lives[j][1];
    };
    const next = rows[i + 1];
    const dt = (next?.t ?? result.time) - row.t;
    const taken = row.life - (next?.life ?? lives.at(-1)[1]);
    return { ...row, striker, struck, cluster, opponent: result.pair[1], down: row.posture !== "standing",
      dt, taken, actual: horizons.map(after) };
  });
}

const inputs = (row, feet) => observedFeatures(row.striker, row.struck, row.range, row.velocity, feet ? row.feet : row.phase);

function train(rows, horizons, feet) {
  const standing = rows.filter(row => !row.down);
  const width = OBSERVED_FEATURES.length;
  const n = standing.length;
  const x = new Float64Array(n * width);
  standing.forEach((row, i) => x.set(inputs(row, feet), i * width));
  const edges = binsOf(x, n, width, 64);
  const bins = binned(x, n, width, edges);
  const weights = new Float64Array(n).fill(1);
  const models = horizons.map((_, k) => {
    const selected = standing.flatMap((row, i) => row.actual[k] === null ? [] : [i]);
    const labels = Float64Array.from(standing, row => row.actual[k] ?? 0);
    const { base, trees } = weightedSquared(bins, width, edges, n, selected, weights, labels,
      { rounds: 40, depth: 3, rate: .1, minLeaf: 80, lambda: 20, subsample: 1, colsample: 1 }, 1);
    return { base, trees };
  });
  const exposed = rows.filter(row => row.down);
  const down = {};
  // Pool a sparse posture towards the overall rate, with the mean exposure per posture as prior.
  const groups = Object.groupBy(exposed, row => row.posture);
  const count = Object.keys(groups).length;
  for (const [name, group] of Object.entries({ any: exposed, ...groups })) {
    const seconds = sum(group.map(row => row.dt));
    const lost = sum(group.map(row => row.taken));
    const prior = down.any;
    if (seconds) down[name] = { seconds, lost, rate: prior ?
      (lost + prior.lost / count) / (seconds + prior.seconds / count) : lost / seconds };
  }
  const bodies = [...new Map(rows.flatMap(r => [r.striker, r.struck]).map(body => [JSON.stringify(body), body])).values()];
  return { features: OBSERVED_FEATURES, bodies, horizons, models, down };
}

function predict(model, row, feet) {
  if (row.phase === "down" || row.phase === "rising") return model.horizons.map(() => 0);
  if (!row.down) return losses(model.models, inputs(row, feet));
  const exposure = model.down[row.posture] ?? model.down.any;
  return exposure ? model.horizons.map(s => s * exposure.rate) : row.before;
}

// A separate observer per duel. Update once a half-second has passed, from life now visible.
// Only comparable, non-overlapping exposures contribute to a correction.
function compare(bout, fixed, feet) {
  const history = new Map();
  let last;
  for (const row of bout) {
    row.fixed = predict(fixed, row, false);
    row.withFeet = predict(feet, row, true);
    row.zone = row.range < 1.4 ? "near" : "far";
    const key = row.posture + "/" + row.zone;
    if (last && last.key !== key) last = null;
    if (last && row.t - last.t >= .5 - 1e-8) {
      const record = history.get(key) ?? { expected: 0, actual: 0 };
      record.expected = record.expected * .9 + last.prediction;
      record.actual = record.actual * .9 + last.life - row.life;
      history.set(key, record);
      last = null;
    }
    last ??= { key, t: row.t, life: row.life, prediction: row.fixed[0] };
    const evidence = history.get(key);
    const factor = evidence ? (.1 + evidence.actual) / (.1 + evidence.expected) : 1;
    row.adapted = row.fixed.map(loss => loss * factor);
  }
  return bout;
}

const sum = values => values.reduce((a, b) => a + b, 0);
const mean = values => sum(values) / values.length;
const methods = ["before", "bounded", "fixed", "withFeet", "adapted"];
function summary(rows, k) {
  const valid = rows.filter(row => row.actual[k] !== null);
  if (!valid.length) return null;
  const clusters = Object.values(Object.groupBy(valid, row => row.cluster));
  const result = { n: valid.length, fights: clusters.length, actual: sum(valid.map(row => row.actual[k])) };
  for (const name of methods) {
    const prediction = (row, which) => which === "bounded" ? Math.min(1, row.before[k]) : row[which][k];
    const error = (row, which) => (prediction(row, which) - row.actual[k]) ** 2;
    const base = name === "fixed" ? "bounded" : "fixed";
    const differences = clusters.map(group => mean(group.map(row => error(row, name) - error(row, base))));
    const delta = mean(differences);
    const se = differences.length < 2 ? null :
      Math.sqrt(mean(differences.map(x => (x - delta) ** 2)) / (differences.length - 1));
    result[name] = { predicted: sum(valid.map(row => prediction(row, name))), mse: mean(valid.map(row => error(row, name))), delta, se };
  }
  return result;
}

function exposures(bouts, model) {
  const spans = [];
  for (const rows of bouts) {
    let current;
    for (const row of rows) {
      if (!row.down) { current = null; continue; }
      if (current?.posture !== row.posture) {
        current = { posture: row.posture, seconds: 0, lost: 0, before: 0, fixed: 0 };
        spans.push(current);
      }
      current.seconds += row.dt;
      current.lost += row.taken;
      current.before += row.before[0] * row.dt / model.horizons[0];
      current.fixed += row.fixed[0] * row.dt / model.horizons[0];
    }
  }
  const grouped = Object.groupBy(spans, span => span.posture);
  for (const [key, group] of Object.entries(Object.groupBy(spans, span => span.seconds < 1 ? "short" : "long"))) grouped[key] = group;
  return Object.fromEntries(Object.entries(grouped).map(([key, group]) => [key, {
    n: group.length, seconds: sum(group.map(r => r.seconds)), actual: sum(group.map(r => r.lost)),
    before: sum(group.map(r => r.before)), fixed: sum(group.map(r => r.fixed)),
    mseBefore: mean(group.map(r => (r.before - r.lost) ** 2)), mseFixed: mean(group.map(r => (r.fixed - r.lost) ** 2)),
  }]));
}

function report(rows, horizons) {
  const groups = { all: rows };
  groups.upright = rows.filter(row => !row.down && row.phase !== "down" && row.phase !== "rising");
  groups.unarmed = groups.upright.filter(row => !row.striker.held && !row.struck.held);
  for (const [name, group] of Object.entries({
    opponent: r => r.opponent, range: r => r.zone, held: r => r.opponent.split("/").at(-1),
    posture: r => r.posture, foe: r => r.phase, timing: r => r.opponent + (r.t < 10 ? "/early" : "/late"),
  })) for (const [key, values] of Object.entries(Object.groupBy(rows, group))) groups[name + "/" + key] = values;
  const scores = Object.fromEntries(Object.entries(groups).map(([key, group]) => [key, horizons.map((_, i) => summary(group, i))]));
  const alarms = {};
  for (const key of ["phase", "feet"]) {
    const valid = rows.filter(row => row.actual[0] !== null);
    alarms[key] = { missed: valid.filter(r => r.actual[0] > 0 && r[key] !== "striking").length,
      false: valid.filter(r => r.actual[0] === 0 && r[key] === "striking").length };
  }
  return { scores, alarms };
}

export function fit(directory, ids, horizons, id) {
  const groups = read(directory, ids);
  const rows = groups.train.flatMap(bout => label(bout, horizons));
  const fixed = train(rows, horizons, false);
  const feet = train(rows, horizons, true);
  const bouts = groups.test.map(bout => compare(label(bout, horizons), fixed, feet));
  const test = bouts.flat();
  const { scores, alarms } = report(test, horizons);
  const write = (name, value) => writeFileSync(directory + "/" + id + "." + name + ".json",
    JSON.stringify(value) + "\n", { flag: "wx" });
  write("model", { ...fixed, records: ids });
  write("report", { scores, alarms, records: ids, exposures: exposures(bouts, fixed) });
  console.log(JSON.stringify({ id, rows: rows.length, heldOut: test.length, alarms, down: fixed.down }));
  for (const key of ["all", "range/near", "range/far"]) console.log(key, JSON.stringify(scores[key]));
}
