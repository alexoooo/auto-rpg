// Each trial's fall: the centre's direction of travel as it drops below 0.75 m against the run's heading before it (forward/back/side), and the trunk's lean then.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance."; const V = "body.mind.layers.view.segments.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) v = JSON.parse(v); return v; };
for (const [id, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  let k = rows.findIndex((r) => { const c = P(r, ix, B + "reading.centre"); return c && c.y < 0.75; }); if (k < 0) { console.log(id.slice(0, 8), "stands"); continue; }
  const before = rows[Math.max(0, k - 60)], at = rows[k]; const v0 = P(before, ix, B + "reading.velocity"), s0 = Math.hypot(v0.x, v0.z); const ux = v0.x / s0, uz = v0.z / s0;
  const c0 = P(rows[Math.max(0, k - 30)], ix, B + "reading.centre"), c1 = P(at, ix, B + "reading.centre");
  const dx = c1.x - c0.x, dz = c1.z - c0.z; const fwd = dx * ux + dz * uz, side = dx * uz - dz * ux;
  const head = P(at, ix, V + "head").position, hip = P(at, ix, V + "lowerTrunk").position; const lf = (head.x - hip.x) * ux + (head.z - hip.z) * uz, ls = (head.x - hip.x) * uz - (head.z - hip.z) * ux;
  const L = P(rows[Math.max(0, k - 30)], ix, B + "reading.ends.foot.left.touching"), R = P(rows[Math.max(0, k - 30)], ix, B + "reading.ends.foot.right.touching");
  console.log(`${id.slice(0, 8)} at ${(k / 60).toFixed(2)} s, ${s0.toFixed(1)} m/s a second before | centre's last half second: ${fwd.toFixed(2)} on, ${side.toFixed(2)} aside | head over hip ${lf.toFixed(2)} on, ${ls.toFixed(2)} aside | soles ${L ? "L" : ""}${R ? "R" : ""}`); }
