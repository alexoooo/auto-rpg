// At each flying touchdown, by speed band: the hold's ahead asked, the swing sole's place ahead and below the centre the frame
// before (plan.hold), against the reach; and ahead asked/sole ahead at take-off of the other foot (the flight's start).
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { const i = ix(q); if (!i) return null; let v = r[i]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const bands = {};
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33; const any = (r) => on(r, "left") || on(r, "right");
  let s0 = -1;
  for (let i = 1; i < rows.length; i++) { if (any(rows[i - 1]) && !any(rows[i])) s0 = i; if (!any(rows[i]) || any(rows[i - 1]) || s0 < 0) continue;
    const v = P(rows[i], ix, B + "reading.velocity"); const sp = Math.hypot(v.x, v.z); if (sp < 2 || !P(rows[i], ix, B + "step.running") || P(rows[i], ix, B + "reading.centre").y < 0.7) continue;
    const h1 = String(P(rows[i - 1], ix, B + "plan.hold") ?? "").split("|"); const h0 = String(P(rows[s0], ix, B + "plan.hold") ?? "").split("|"); if (h1.length < 6 || h0.length < 6) continue;
    const b = (Math.floor(sp * 2) / 2).toFixed(1); (bands[b] ??= []).push([+h0[1], +h0[2], +h1[1], +h1[2], +h1[3], +h1[4], +h1[5]]); } }
const med = (xs) => { const s = xs.filter((x) => !isNaN(x)).sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
console.log("m/s   take-off: asked  sole | landing: asked  sole  sole-below  below-asked  reach   n");
for (const k of Object.keys(bands).sort()) console.log(k.padEnd(5), bands[k][0].map((_, c) => med(bands[k].map((y) => y[c])).toFixed(3).padStart(8)).join(" "), String(bands[k].length).padStart(4));
