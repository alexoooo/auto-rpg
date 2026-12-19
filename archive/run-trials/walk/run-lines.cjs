// Each trial's steps from the running entry: time since entry, * if the step before flew, the trunk's tilt; then its end.
const path = require("path"); const all = require(path.resolve(process.argv[2]));
const B = "body.mind.layers.motor.balance", V = "body.mind.layers.view";
const axis = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
for (const [id, t] of Object.entries(all)) {
  const ix = (p) => t.paths.indexOf(p) + 1; const P = (r, p) => { const v = r[ix(p)]; if (typeof v !== "string") return v; try { return JSON.parse(v); } catch { return v; } };
  let entered = null, line = [], flew = false, last = null;
  for (const r of t.rows) {
    const c = P(r, B + ".reading.centre"), v = P(r, B + ".reading.velocity");
    if (P(r, B + ".step.running") && entered === null) entered = r[0];
    if (entered === null) continue;
    const u = axis(P(r, V + ".segments.lowerTrunk.rotation")); const tilt = Math.atan2(Math.hypot(u[0], u[2]), Math.abs(u[1])) * 57.3;
    const ph = P(r, B + ".step.underway.phase"); const foot = ph === "swing" ? P(r, B + ".step.underway.swing.foot") : null;
    if (P(r, B + ".step.underway.flown")) flew = true;
    if (foot && foot !== last) { line.push((r[0] - entered).toFixed(2) + (flew ? "*" : "") + ":" + tilt.toFixed(0)); flew = false; last = foot; }
    if (tilt > 45 || c.y < 0.6) { line.push(`END ${(r[0] - entered).toFixed(2)} v${Math.hypot(v.x, v.z).toFixed(1)} y${c.y.toFixed(2)} tilt${tilt.toFixed(0)}`); break; }
  }
  console.log(id, line.join(" "));
}
