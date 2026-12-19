// A walk trace's trials: when each falls, and from 1.5 s before its fall (or the stop's last 3 s), every 0.1 s: speed, the
// centre's height, which feet bear, the step under way's foot and phase, plan.missed (N), the plan's lead over the centre.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance."; const only = process.argv[3];
const P = (r, ix, q) => { const i = ix(q); if (!i) return null; let v = r[i]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
for (const [id, t] of Object.entries(all)) { if (only && id !== only) continue; const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  const k = rows.findIndex((r) => r[0] > 1 && P(r, ix, B + "reading.centre")?.y < 0.6); const end = k < 0 ? rows.length - 1 : k;
  console.log(id, k < 0 ? "up" : "falls " + rows[k][0].toFixed(2));
  if (!only) continue;
  for (let i = Math.max(0, end - 180); i <= end; i += 12) { const r = rows[i]; const v = P(r, ix, B + "reading.velocity"); const c = P(r, ix, B + "reading.centre"); const m = P(r, ix, B + "plan.missed"); const pl = P(r, ix, B + "reading.plan");
    const ld = ["left", "right"].map((sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33 ? sd[0].toUpperCase() : "-").join("");
    console.log("  " + r[0].toFixed(2), "v", Math.hypot(v.x, v.z).toFixed(2), "h", c.y.toFixed(2), ld, String(P(r, ix, B + "step.underway.swing.foot") ?? "").replace("foot.", ""), P(r, ix, B + "step.underway.phase"),
      "missed", m ? [m.x, m.y, m.z].map((x) => x.toFixed(0)).join(",") : "-", "plan-c", pl ? [(pl.x - c.x), (pl.z - c.z)].map((x) => x.toFixed(2)).join(",") : "-"); } }
