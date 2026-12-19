// Running single-support stances at 1.4+ m/s, tenths 2-9: each freedom among the four largest misses of the solve's
// acceleration (plan.acc), how often, its median |gap|, and the share of those frames it stood within 2 degrees of a stop.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const C = {}; let frames = 0;
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 1; i < rows.length - 1; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
    let j = i; while (j + 1 < rows.length - 1 && on(rows[j + 1], sd)) j++; if (rows[j][0] - rows[i][0] < 0.08 || !P(rows[i], ix, B + "step.running") || P(rows[i], ix, B + "reading.centre").y < 0.75) { i = j; continue; }
    const v0 = P(rows[i], ix, B + "reading.velocity"); if (Math.hypot(v0.x, v0.z) < 1.4) { i = j; continue; }
    for (let k = i; k <= j; k++) { if (on(rows[k], ot) || 10 * (k - i) / (j - i + 1) < 2) continue; const s = String(rows[k + 1][ix(B + "plan.acc")] ?? ""); if (!s) continue; frames++;
      for (const e of s.split(";")) { const m = e.match(/^(.*):(-?\d+)\/(-?\d+)@(-?\d+)$/); if (!m) continue; const key = m[1].replace(sd, "stance").replace(ot, "swing"); (C[key] ??= []).push([+m[2], +m[4]]); } } i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[s.length >> 1]; };
console.log(frames, "stance frames, tenths 2-9");
for (const [n, xs] of Object.entries(C).sort((a, b) => b[1].length - a[1].length).slice(0, 14))
  console.log(n.padEnd(20), String(Math.round(100 * xs.length / frames)).padStart(3) + "%", "|gap|", String(Math.round(med(xs.map((x) => Math.abs(x[0]))))).padStart(5),
    " at a stop", String(Math.round(100 * xs.filter((x) => x[1] <= 2).length / xs.length)).padStart(3) + "%", " gap at a stop", String(Math.round(med(xs.filter((x) => x[1] <= 2).map((x) => Math.abs(x[0]))) ?? 0)).padStart(5), " away", String(Math.round(med(xs.filter((x) => x[1] > 2).map((x) => Math.abs(x[0]))) ?? 0)).padStart(5));
