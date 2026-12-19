// Running single-support stances on the load reading at 1.4+ m/s: which freedoms' accelerations most missed the solve's
// (plan.acc: the four largest realized-less-found per step, rad/s^2), how often each is among them, and its median gap.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const C = {}; let frames = 0;
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 1; i < rows.length - 1; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
    let j = i; while (j + 1 < rows.length - 1 && on(rows[j + 1], sd)) j++; if (rows[j][0] - rows[i][0] < 0.08 || !P(rows[i], ix, B + "step.running") || P(rows[i], ix, B + "reading.centre").y < 0.75) { i = j; continue; }
    const v0 = P(rows[i], ix, B + "reading.velocity"); if (Math.hypot(v0.x, v0.z) < 1.4) { i = j; continue; }
    for (let k = i; k <= j; k++) { if (on(rows[k], ot)) continue; const s = String(rows[k + 1][ix(B + "plan.acc")] ?? ""); if (!s) continue; frames++;
      for (const e of s.split(";")) { const [n, g] = e.split(":"); const [gap, found] = g.split("/").map(Number); const key = n.replace(sd, "stance").replace(ot, "swing"); (C[key] ??= Array.from({ length: 10 }, () => []))[Math.min(9, Math.floor(10 * (k - i) / (j - i + 1)))].push(Math.abs(gap)); } } i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
console.log(frames, "stance frames; by tenth: median |gap| where among the four largest (count)");
for (const n of ["hip.stance fle", "knee.stance fle", "ankle.stance dor", "ankle.stance inv", "lumbar fle", "lumbar lat", "hip.swing fle"]) { const T = C[n]; if (!T) continue;
  console.log(n.padEnd(17) + T.map((x) => (String(Math.round(med(x))) + "(" + x.length + ")").padStart(10)).join("")); }
