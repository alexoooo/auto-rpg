// The upright running measure over every traced trial: from the running state's entry until the trunk tilts past 45°
// or the centre of mass drops under 0.6 m (or the trace ends): flying steps landed (a swing begun while running after
// one that flew), seconds run, distance covered and top speed. Args: the trace, then optionally a second to pair with.
const path = require("path");
const B = "body.mind.layers.motor.balance", V = "body.mind.layers.view";
const axis = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
function measure(file) {
  const all = require(path.resolve(file));
  const out = {};
  for (const [id, t] of Object.entries(all)) {
    const ix = (p) => t.paths.indexOf(p) + 1;
    const P = (r, p) => { const v = r[ix(p)]; if (typeof v !== "string") return v; try { return JSON.parse(v); } catch { return v; } };
    let entered = null, ended = null, steps = 0, flew = false, last = null, top = 0, x0 = null, dist = 0;
    for (const r of t.rows) {
      const c = P(r, B + ".reading.centre"), v = P(r, B + ".reading.velocity");
      if (P(r, B + ".step.running") && entered === null) { entered = r[0]; x0 = c; }
      if (entered === null || ended !== null) continue;
      const u = axis(P(r, V + ".segments.lowerTrunk.rotation"));
      const tilt = Math.atan2(Math.hypot(u[0], u[2]), Math.abs(u[1])) * 57.3;
      if (tilt > 45 || c.y < 0.6) { ended = r[0]; continue; }
      const phase = P(r, B + ".step.underway.phase");
      const foot = phase === "swing" ? P(r, B + ".step.underway.swing.foot") : null;
      if (P(r, B + ".step.underway.flown")) flew = true;
      if (foot && foot !== last) { if (flew) steps++; flew = false; last = foot; }
      top = Math.max(top, Math.hypot(v.x, v.z));
      dist = Math.hypot(c.x - x0.x, c.z - x0.z);
    }
    const end = t.rows[t.rows.length - 1][0];
    out[id] = { entered: entered !== null, steps, ran: entered === null ? 0 : (ended ?? end) - entered, dist, top };
  }
  return out;
}
const keys = [["flying steps", (r) => r.steps], ["seconds run", (r) => r.ran], ["metres run", (r) => r.dist], ["top m/s", (r) => r.top]];
const a = measure(process.argv[2]);
const ids = Object.keys(a);
const stat = (xs) => { const m = xs.reduce((s, x) => s + x, 0) / xs.length; const sd = Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(xs.length - 1, 1)); return [m, sd / Math.sqrt(xs.length)]; };
console.log(`${path.basename(process.argv[2])}: ${ids.length} trials, ${ids.filter((i) => a[i].entered).length} enter running`);
for (const [k, f] of keys) { const [m, e] = stat(ids.map((i) => f(a[i]))); console.log(`  ${k.padEnd(13)} ${m.toFixed(3)} ± ${e.toFixed(3)}`); }
if (process.argv[3]) {
  const b = measure(process.argv[3]);
  const both = ids.filter((i) => b[i]);
  console.log(`paired, second less first, over ${both.length}:`);
  for (const [k, f] of keys) { const [m, e] = stat(both.map((i) => f(b[i]) - f(a[i]))); console.log(`  ${k.padEnd(13)} ${(m >= 0 ? "+" : "") + m.toFixed(3)} ± ${e.toFixed(3)}`); }
}
