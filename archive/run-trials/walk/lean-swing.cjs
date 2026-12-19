// Trunk lean (deg, + forward along the velocity) by speed band: mean, spread, and mean rate in stance and in flight (by touch).
const path = require("path"); const all = require(path.resolve(process.argv[2])); const lo = +process.argv[3], hi = +process.argv[4];
const axisUp = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
const B = "body.mind.layers.motor.balance.reading.", V = "body.mind.layers.view.segments.lowerTrunk.rotation";
let n = 0, s = 0, ss = 0, rs = 0, nrs = 0, rf = 0, nrf = 0, ranges = [];
for (const [id, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const P = (r, q) => { const v = r[ix(q)]; try { return typeof v === "string" && /^[\[{]/.test(v) ? JSON.parse(v) : v; } catch { return v; } };
  let prev = null, mn = Infinity, mx = -Infinity;
  for (const r of t.rows) { const v = P(r, B + "velocity"), q = P(r, V); if (!v || !q) { prev = null; continue; } const sp = Math.hypot(v.x, v.z); if (sp < lo || sp > hi) { prev = null; continue; }
    const u = axisUp(q); const lean = -Math.atan2(u[0] * v.x / sp + u[2] * v.z / sp, Math.abs(u[1])) * 57.3; if (Math.abs(lean) > 35) break;
    n++; s += lean; ss += lean * lean; mn = Math.min(mn, lean); mx = Math.max(mx, lean);
    const touch = P(r, B + "ends.foot.left.touching") || P(r, B + "ends.foot.right.touching");
    if (prev && r[0] - prev.t < 0.03) { const d = Math.abs(lean - prev.lean) / (r[0] - prev.t); if (touch) { rs += d; nrs++; } else { rf += d; nrf++; } }
    prev = { t: r[0], lean }; }
  if (mx > mn) ranges.push((mx - mn).toFixed(0)); }
const m = s / n; console.log(`${lo}-${hi} m/s: frames ${n}, lean ${m.toFixed(1)} sd ${Math.sqrt(ss / n - m * m).toFixed(1)}, |rate| stance ${(rs / nrs).toFixed(0)} flight ${(rf / nrf).toFixed(0)} deg/s; range per trial ${ranges.join(" ")}`);
