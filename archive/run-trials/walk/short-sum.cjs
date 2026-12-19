// Mean shortfall along and pitch (N, N.m) and trunk lean gain per frame (deg/s) while running and bearing, per trial.
const path = require("path"); const all = require(path.resolve(process.argv[2]));
const axisUp = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
for (const [id, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const B = "body.mind.layers.motor.balance.";
  const P = (r, q) => { const v = r[ix(q)]; try { return typeof v === "string" && /^[\[{]/.test(v) ? JSON.parse(v) : v; } catch { return v; } };
  let n = 0, fa = 0, mp = 0, nf = 0, dl = 0, dlf = 0, prev = null;
  for (const r of t.rows) { const v = P(r, B + "reading.velocity"), q = P(r, "body.mind.layers.view.segments.lowerTrunk.rotation"); if (!v || !q || !P(r, B + "step.running")) { prev = null; continue; }
    const sp = Math.hypot(v.x, v.z) || 1, ux = v.x / sp, uz = v.z / sp; const u = axisUp(q); const lean = -Math.atan2(u[0] * ux + u[2] * uz, Math.abs(u[1])) * 57.3;
    const touch = P(r, B + "reading.ends.foot.left.touching") || P(r, B + "reading.ends.foot.right.touching");
    if (prev && Math.abs(lean - prev.lean) < 10) { const d = (lean - prev.lean) / (r[0] - prev.t); if (touch) { dl += d; n++; } else { dlf += d; nf++; } }
    if (touch) { const sf = P(r, B + "reading.shortfall"); fa += Math.abs(sf.force.x * ux + sf.force.z * uz); mp += Math.abs(sf.moment.x * uz - sf.moment.z * ux); }
    prev = { t: r[0], lean }; }
  console.log(id, "bearing frames", n, "|short along|", (fa / n).toFixed(0), "|pitch|", (mp / n).toFixed(0), "lean rate bearing", (dl / n).toFixed(1), "flight", (dlf / nf).toFixed(1)); }
