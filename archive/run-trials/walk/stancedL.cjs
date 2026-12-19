// Per running stance at 1.4+ m/s: where the sole lands against the centre along the run, and the pitch momentum it adds over
// the stance (take-off less touchdown), with the speed it gains: binned by the landing's place.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const S = [];
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  const down = (r) => ["left", "right"].filter((sd) => P(r, ix, B + "reading.ends.foot." + sd + ".touching"));
  for (let i = 1; i < rows.length; i++) { const q = rows[i - 1], r = rows[i]; if (P(r, ix, B + "reading.centre").y < 0.75) break;
    if (down(q).length !== 0 || down(r).length !== 1) continue; const sd = down(r)[0];
    let j = i; while (j + 1 < rows.length && down(rows[j + 1]).length === 1 && down(rows[j + 1])[0] === sd) j++;
    if (j + 1 >= rows.length || down(rows[j + 1]).length !== 0 || rows[j][0] - r[0] < 0.08) continue; // flight - stance - flight only
    const v = P(r, ix, B + "reading.velocity"), sp = Math.hypot(v.x, v.z); if (sp < 1.4) continue; const ux = v.x / sp, uz = v.z / sp;
    const c = P(r, ix, B + "reading.centre"), f = P(r, ix, B + "reading.ends.foot." + sd + ".middle");
    const pitch = (row) => { const L = P(row, ix, B + "reading.momentum"); return L.x * uz - L.z * ux; };
    const v2 = P(rows[j], ix, B + "reading.velocity");
    S.push({ d: (f.x - c.x) * ux + (f.z - c.z) * uz, L0: pitch(r), dL: pitch(rows[j]) - pitch(r), dv: v2.x * ux + v2.z * uz - sp, T: rows[j][0] - r[0], sp }); } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(2) : "-"; };
console.log(`${S.length} flight-stance-flight stances at 1.4+ m/s, median speed ${med(S.map(s=>s.sp))}`);
for (const [lo, hi] of [[-9, 0], [0, 0.1], [0.1, 0.2], [0.2, 0.3], [0.3, 9]]) { const x = S.filter((s) => s.d >= lo && s.d < hi);
  console.log(`lands ${lo}..${hi} ahead: ${x.length}; pitch at touchdown ${med(x.map(s => s.L0))}, gained ${med(x.map(s => s.dL))}; speed gained ${med(x.map(s => s.dv))}; stance ${med(x.map(s=>s.T))} s`); }
