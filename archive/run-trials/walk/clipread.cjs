// Single-support running stances at 1.4+ m/s: share of frames with a stance knee's extension past its strength, and the median
// excess, over the middle of the stance (tenths 3-7); and the ankle's.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
let n = 0, knee = 0, ankle = 0; const ex = [];
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => !!P(r, ix, B + "reading.ends.foot." + sd + ".touching");
  for (const sd of ["left", "right"]) for (let i = 1; i < rows.length; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue; let j = i; while (j + 1 < rows.length && on(rows[j + 1], sd)) j++;
    if (rows[j][0] - rows[i][0] < 0.08 || !P(rows[i], ix, B + "step.running") || P(rows[i], ix, B + "reading.centre").y < 0.75) { i = j; continue; } const v = P(rows[i], ix, B + "reading.velocity"); if (Math.hypot(v.x, v.z) < 1.4) { i = j; continue; }
    for (let k = i; k <= j; k++) { const tenth = Math.floor(10 * (k - i) / (j - i + 1)); if (tenth < 3 || tenth > 7) continue; n++; const o = String(rows[k][ix(B + "reading.shortfall.over")] ?? "");
      const kk = o.split(";").find((e) => e.startsWith("knee." + sd)); if (kk) { knee++; const [, tq, st] = kk.split("|"); ex.push(Math.abs(+tq - +st)); } if (o.includes("ankle." + sd)) ankle++; } i = j; } }
const s = [...ex].sort((a, b) => a - b);
console.log(`mid-stance frames ${n}: knee past strength ${(100 * knee / n).toFixed(0)}% by ${s.length ? s[s.length >> 1].toFixed(0) : "-"} N m; ankle ${(100 * ankle / n).toFixed(0)}%`);
