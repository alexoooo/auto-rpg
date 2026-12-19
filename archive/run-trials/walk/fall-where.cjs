// Each trial's first fall (trunk past 35 deg forward or back while moving over 0.8 m/s): running or walking, the speed, and whether it ran before.
const path = require("path"); const all = require(path.resolve(process.argv[2]));
const axisUp = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
const B = "body.mind.layers.motor.balance", V = "body.mind.layers.view"; const tally = { run: 0, walk: 0, walkAfterRun: 0, none: 0 }; const sp = { run: [], walk: [], walkAfterRun: [] }; const first = [];
for (const [id, t] of Object.entries(all)) {
  const ix = (p) => t.paths.indexOf(p) + 1; const P = (r, p) => { const v = r[ix(p)]; try { return typeof v === "string" && /^[\[{]/.test(v) ? JSON.parse(v) : v; } catch { return v; } };
  let ran = false, done = false, runAt = null;
  for (const r of t.rows) { const v = P(r, B + ".reading.velocity"), q = P(r, V + ".segments.lowerTrunk.rotation"); if (!v || !q) continue; const run = !!P(r, B + ".step.running"); if (run && runAt === null) runAt = r[0]; ran ||= run;
    const s = Math.hypot(v.x, v.z); const u = axisUp(q); const tilt = Math.acos(Math.min(1, Math.abs(u[1]))) * 57.3;
    if (s > 0.8 && tilt > 35) { const k = run ? "run" : ran ? "walkAfterRun" : "walk"; tally[k]++; sp[k].push(s.toFixed(1) + "@" + r[0].toFixed(1)); done = true; break; } }
  if (!done) tally.none++; first.push(runAt === null ? "-" : runAt.toFixed(2));
}
console.log(tally, sp); console.log("running begins at", first.join(" "));
