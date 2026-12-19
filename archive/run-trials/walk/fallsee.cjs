// One trial from its stop order to its fall: every 0.05 s the speed, centre height, vertical speed, pitch momentum along the run,
// trunk pitch (deg, forward +), each foot's load and its middle ahead of the centre, running, the plan's speed.
const B = "body.mind.layers.motor.balance.";
const [file, name] = process.argv.slice(2); const t = require(require("path").resolve(file))[name];
const ix = (q) => t.paths.indexOf(q) + 1; const P = (r, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) v = JSON.parse(v); return v; };
const R = t.rows; let t0 = 15; let last = -1;
for (const r of R) { if (r[0] < t0 - 0.1 || r[0] < last + 0.05) continue; last = r[0];
  const c = P(r, B + "reading.centre"), v = P(r, B + "reading.velocity"), m = P(r, B + "reading.momentum"); const s = Math.hypot(v.x, v.z); const hx = v.x / s, hz = v.z / s;
  const q = P(r, "body.mind.layers.view.segments.lowerTrunk.rotation"); let pitch = "?";
  if (q) { const [x, y, z, w] = Array.isArray(q) ? q : [q.x, q.y, q.z, q.w]; const ux = 2 * (x * y - w * z), uy = 1 - 2 * (x * x + z * z), uz = 2 * (y * z + w * x); pitch = (Math.atan2(ux * hx + uz * hz, uy) * 180 / Math.PI).toFixed(0); }
  const L = m ? (m.x * hz - m.z * hx).toFixed(1) : "?"; const pv = P(r, B + "plan.velocity");
  const ft = ["left", "right"].map((sd) => { const l = P(r, B + "reading.ends.foot." + sd + ".load") ?? 0; const f = P(r, B + "reading.ends.foot." + sd + ".middle"); return (l > 0.33 ? "#" : ".") + ((f.x - c.x) * hx + (f.z - c.z) * hz).toFixed(2) + "^" + f.y.toFixed(2); }).join(" ");
  console.log(`${r[0].toFixed(2)} v ${s.toFixed(2)} y ${c.y.toFixed(2)} vy ${v.y.toFixed(2)} L ${L} trunk ${pitch} ${ft} ${P(r, B + "step.running") ? "R" : "w"} plan ${pv ? Math.hypot(pv.x, pv.z).toFixed(2) : "-"}`); }
