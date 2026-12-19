// Flying stances by speed band: stance and flight s, vertical impulse over m g (stance + flight), the landing's place ahead of
// the centre m, the whole body's pitch momentum at mid-stance (+ forward), n; then falls by the band they fell in.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { const i = ix(q); if (!i) return null; let v = r[i]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const bands = {}; const falls = {};
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33; const any = (r) => on(r, "left") || on(r, "right");
  const g = (k) => { const s = String(P(rows[k], ix, B + "reading.groups") ?? ""); return s.includes("|") ? s.split("|").map(Number).slice(0, 4).reduce((a, b) => a + b, 0) : NaN; };
  let kf = rows.findIndex((r) => r[0] > 2 && P(r, ix, B + "reading.centre").y < 0.6); const end = kf < 0 ? rows.length - 1 : kf;
  if (kf >= 0) { const v = P(rows[Math.max(0, kf - 30)], ix, B + "reading.velocity"); const b = (Math.floor(Math.hypot(v.x, v.z) * 2) / 2).toFixed(1); falls[b] = (falls[b] ?? 0) + 1; }
  for (let i = 1; i < end; i++) { if (!any(rows[i]) || any(rows[i - 1])) continue; const sd = on(rows[i], "left") ? "left" : "right";
    let j = i; while (j + 1 < end && on(rows[j + 1], sd)) j++; let e = j + 1; while (e < end && !any(rows[e])) e++;
    const v = P(rows[i], ix, B + "reading.velocity"); const sp = Math.hypot(v.x, v.z); if (sp < 2 || !P(rows[i], ix, B + "step.running") || j - i < 3 || e >= end) { i = j; continue; }
    const c = P(rows[i], ix, B + "reading.centre"); const m = P(rows[i], ix, B + "reading.ends.foot." + sd + ".middle");
    const ahead = -((c.x - m.x) * v.x + (c.z - m.z) * v.z) / sp; const vj = P(rows[j], ix, B + "reading.velocity");
    const T = rows[j][0] - rows[i][0]; const F = rows[e][0] - rows[j][0]; const ratio = (vj.y - v.y + 9.81 * T) / (9.81 * (T + F));
    const b = (Math.floor(sp * 2) / 2).toFixed(1); (bands[b] ??= []).push([T, F, ratio, ahead, g(Math.round((i + j) / 2)), c.y]); i = j; } }
const med = (xs) => { const s = xs.filter((x) => !isNaN(x)).sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
console.log("m/s   stance  flight  impulse  ahead  mid-pitch  height   n  falls");
for (const k of Object.keys({ ...bands, ...falls }).sort()) { const x = bands[k] ?? [];
  console.log(k.padEnd(5), [0, 1, 2, 3, 4, 5].map((c) => med(x.map((y) => y[c])).toFixed(c === 4 ? 1 : c < 2 ? 3 : 2).padStart(7)).join(" "), String(x.length).padStart(3), String(falls[k] ?? 0).padStart(5)); }
