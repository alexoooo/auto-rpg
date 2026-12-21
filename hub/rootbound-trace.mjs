/** A control-step record for the hub's unrated investigation. */
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { defaultMind, treeData } from "../src/app/catalog.ts";
import { dataOf } from "../src/core/data/store.ts";
import { EMPTY_LOADOUT } from "../src/core/bodies/items/carried.ts";
import { DEFAULT_ENGINE } from "../src/core/physics/engines.ts";

const at = v => [v.x, v.y, v.z];
const sha = data => createHash("sha256").update(JSON.stringify(data)).digest("hex");
const filename = key => ".tmp/rootbound/" + key + ".json.gz";

function inputs(world, other) {
  const configs = ["man", other].map(body => defaultMind(body, EMPTY_LOADOUT));
  const keys = new Set(configs.flatMap(treeData));
  return { engine: DEFAULT_ENGINE, dt: world.dt, delay: world.delay, configs,
    assets: Object.fromEntries([...keys].map(key => [key, sha(dataOf(key))])) };
}

function kick(entry, view) {
  const { limb, foe, region, readiness } = entry;
  const { kind, reason, window } = readiness;
  const target = view.senses.others.find(o => o.id === foe);
  const foot = view.legs.ends[limb].middle;
  const closest = Math.min(...[...target.segments.values()].map(s => Math.hypot(
    s.centre.x - foot.x, s.centre.y - foot.y, s.centre.z - foot.z)));
  return { limb, foe, region, kind, reason, down: target.down, closest,
    centre: at(target.centre), prediction: window?.strike, aim: window?.at };
}

export function tracing({ fighter, world, key, other }) {
  const { skills, state } = fighter.minded;
  const chooser = state.mind.chooser;
  const carry = skills.command;
  const rows = [];
  let offers;
  let decided;
  skills.command = (view, intent, dt) => {
    const menu = skills.actions.menu();
    const legs = view.legs;
    const actions = skills.report.actions.map(a => [a.action, a.effector, a.phase, a.id]);
    const fresh = offers !== chooser.offers;
    const row = { step: world.steps, time: view.time, down: view.down, centre: at(legs.centre),
      facing: legs.facing, phase: legs.phase, speed: Math.hypot(legs.velocity.x, legs.velocity.z),
      support: Object.entries(legs.ends).map(([id, end]) => [id, end.touching, ...at(end.middle)]),
      actions, decision: decided !== chooser.decided, fresh,
      offers: fresh ? chooser.offers.map(o => [o.name, o.worth]) : undefined,
      requested: intent.actions.map(a => [a.action, a.effector, a.target.body, a.id]),
      kicks: menu.filter(e => e.skill === "low-kick").map(e => kick(e, view)) };
    decided = chooser.decided;
    offers = chooser.offers;
    const result = carry(view, intent, dt);
    row.started = skills.report.actions.filter(a => !actions.some(x => x[3] === a.id)).map(a => [a.action, a.effector, a.target.body, a.id]);
    rows.push(row);
    return result;
  };
  return {
    step(focus, life) {
      const row = rows.at(-1);
      if (row && row.step === world.steps - 1) {
        row.focus = focus;
        row.choice = fighter.minded.report.engagement.phase;
        row.nav = skills.report.navigation.status;
        row.life = life;
      }
    },
    finish(blows) {
      const metadata = inputs(world, other);
      const ended = skills.report.ledger.map(({ action, effector, began, ended, ending, committed }) =>
        ({ action, effector, began, ended, ending, committed }));
      writeFileSync(filename(key), gzipSync(JSON.stringify({ metadata, rows, ended, blows }), { level: 1 }));
      return { key, controls: rows.length, fresh: rows.filter(r => r.fresh).length, inputs: sha(metadata) };
    },
  };
}
