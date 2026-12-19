// For each trial of a run-row trace: the 0.6 s before the trunk passes 45 deg forward, every row: time, phase (S stand, W swing on the ground, F flown),
// the swinging foot, speed, trunk pitch (+ fwd) and its rate.
const path = require("path"); const all = require(path.resolve(process.argv[2])); const n = +(process.argv[3] ?? 4);
const axisUp = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
const B = "body.mind.layers.motor.balance", V = "body.mind.layers.view"; let k = 0;
for (const [id, t] of Object.entries(all)) { if (k++ >= n) break;
  const ix = (p) => t.paths.indexOf(p) + 1; const P = (r, p) => { const v = r[ix(p)]; try { return typeof v === "string" && /^[\[{]/.test(v) ? JSON.parse(v) : v; } catch { return v; } };
  const rows = t.rows.map((r) => { const v = P(r, B + ".reading.velocity"), q = P(r, V + ".segments.lowerTrunk.rotation"); if (!v || !q) return null;
    const sp = Math.hypot(v.x, v.z), ux = v.x / sp, uz = v.z / sp, u = axisUp(q);
    return { t: r[0], ph: P(r, B + ".step.underway.phase"), fl: P(r, B + ".step.underway.flown"), f: String(P(r, B + ".step.underway.swing.foot") ?? "").slice(-1), sp, p: Math.atan2(u[0] * ux + u[2] * uz, Math.abs(u[1])) * 57.3 }; }).filter(Boolean);
  let end = rows.findIndex((r) => r.sp > 1 && Math.abs(r.p) > 40); if (end < 0) { console.log(id, "max", Math.max(...rows.map((r) => r.p)).toFixed(0), "min", Math.min(...rows.map((r) => r.p)).toFixed(0), "top", Math.max(...rows.map((r) => r.sp)).toFixed(1)); end = rows.reduce((b, r, i) => (r.sp > rows[b].sp ? i : b), 0); }
  const s = rows.findIndex((r) => r.t >= rows[end].t - 0.6);
  console.log("== " + id + " over at " + rows[end].t.toFixed(2));
  console.log(rows.slice(s, end + 1).map((r, i, a) => `${r.t.toFixed(2)} ${r.ph === "swing" ? (r.fl ? "F" : "W") : "S"}${r.f} ${r.sp.toFixed(1)} ${r.p.toFixed(0)}`).join(" | "));
}
