// Running flights (both feet off, 1.8+ m/s): the pitch momentum (+ forward) of the leg that just left (trailing), the one that
// lands next (leading), the arms, the trunk and head, and the whole, kg m^2/s, medians at points of the flight and the next stance.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { const i = ix(q); if (!i) return null; let v = r[i]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const pts = ["stance -0.3", "stance -0.1", "take-off", "flight 1/3", "flight 2/3", "landing", "stance 0.1", "stance 0.2", "stance 0.3", "stance 0.5", "stance 0.7", "stance 0.9"];
const G = pts.map(() => ({ trail: [], lead: [], arms: [], rest: [], whole: [] })); const fl = [];
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const ld = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  const g = (k) => { const s = String(P(rows[k], ix, B + "reading.groups") ?? ""); return s.includes("|") ? s.split("|").map(Number) : null; };
  for (let i = 1; i < rows.length - 1; i++) for (const [tr, le] of [["left", "right"], ["right", "left"]]) {
    if (!(ld(rows[i - 1], tr) && !ld(rows[i], tr) && !ld(rows[i], le))) continue; let s0 = i - 1; while (s0 > 0 && ld(rows[s0 - 1], tr)) s0--;
    let j = i; while (j < rows.length - 1 && !ld(rows[j], le) && !ld(rows[j], tr)) j++; if (!ld(rows[j], le) || j - i < 3) continue; let e = j; while (e < rows.length - 1 && ld(rows[e], le)) e++;
    const v = P(rows[i], ix, B + "reading.velocity"); const sp0 = Math.hypot(v.x, v.z); if (sp0 < 3.4 || sp0 >= 3.9 || !P(rows[i], ix, B + "step.running")) continue; fl.push(rows[j][0] - rows[i][0]);
    const at = [i - Math.round(0.3 * (i - s0)), i - Math.round(0.1 * (i - s0)), i, i + Math.round((j - i) / 3), i + Math.round(2 * (j - i) / 3), j, ...[0.1, 0.2, 0.3, 0.5, 0.7, 0.9].map((f) => j + Math.round(f * (e - j)))];
    at.forEach((k, n) => { const q = g(k); if (!q) return; const T = tr === "left" ? q[0] : q[1], L = tr === "left" ? q[1] : q[0]; const x = G[n]; x.trail.push(T); x.lead.push(L); x.arms.push(q[2]); x.rest.push(q[3]); x.whole.push(T + L + q[2] + q[3]); }); } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
console.log("flight s, median", med(fl).toFixed(3), "n", fl.length);
console.log("".padEnd(12) + ["trailing", "leading", "arms", "trunk", "whole"].map((x) => x.padStart(9)).join(""));
G.forEach((x, n) => console.log(pts[n].padEnd(12) + ["trail", "lead", "arms", "rest", "whole"].map((k) => med(x[k]).toFixed(1).padStart(9)).join("")));
