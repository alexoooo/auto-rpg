// Over every trial of a run-row trace: the phase as the trunk passes 35 deg forward, how long that phase had lasted, the speed; and
// the longest stand phase (no step under way) while moving over 1.5 m/s.
const path = require("path"); const all = require(path.resolve(process.argv[2]));
const axisUp = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
const B = "body.mind.layers.motor.balance", V = "body.mind.layers.view"; const tally = {}; const stands = [];
for (const [id, t] of Object.entries(all)) {
  const ix = (p) => t.paths.indexOf(p) + 1; const P = (r, p) => { const v = r[ix(p)]; try { return typeof v === "string" && /^[\[{]/.test(v) ? JSON.parse(v) : v; } catch { return v; } };
  const rows = t.rows.map((r) => { const v = P(r, B + ".reading.velocity"), q = P(r, V + ".segments.lowerTrunk.rotation"); if (!v || !q) return null;
    const sp = Math.hypot(v.x, v.z), ux = v.x / sp, uz = v.z / sp, u = axisUp(q); const ph = P(r, B + ".step.underway.phase");
    return { t: r[0], run: P(r, B + ".step.running"), k: ph === "swing" ? (P(r, B + ".step.underway.flown") ? "F" : "W") : "S", sp, p: -Math.atan2(u[0] * ux + u[2] * uz, Math.abs(u[1])) * 57.3 }; }).filter(Boolean);
  let since = 0, longest = 0, run = 0;
  for (let i = 1; i < rows.length; i++) { if (rows[i].k !== rows[i - 1].k) since = rows[i].t; if (rows[i].k === "S" && rows[i].run) { run += rows[i].t - rows[i - 1].t; longest = Math.max(longest, run); } else run = 0; }
  stands.push(longest);
  const e = rows.findIndex((r) => r.sp > 1 && r.p > 35); if (e < 0) { tally["none"] = (tally["none"] ?? 0) + 1; continue; }
  let j = e; while (j > 0 && rows[j - 1].k === rows[e].k) j--; const key = rows[e].k; (tally[key] ??= []).push(`${(rows[e].t - rows[j].t).toFixed(2)}@${rows[e].sp.toFixed(1)}`);
}
console.log(tally); console.log("longest stand while running, s:", stands.map((x) => x.toFixed(2)).join(" "));
