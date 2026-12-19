// Each foot's time in the air (0.12 s or more): its peak speed forward relative to the body, its time aloft, how far it went
// from behind the centre to ahead of it, by the body's speed.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance."; const V = "body.mind.layers.view.segments.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { const m = v.match(/"position":(\{[^}]*\})/); v = m ? { position: JSON.parse(m[1]) } : null; } } return v; };
const S = [];
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  for (const side of ["left", "right"]) { const key = B + "reading.ends.foot." + side + ".touching";
    for (let i = 1; i < rows.length; i++) { if (P(rows[i], ix, key) || !P(rows[i - 1], ix, key)) continue;
      let j = i; while (j + 1 < rows.length && !P(rows[j + 1], ix, key)) j++; const T = rows[j][0] - rows[i][0]; if (T < 0.12 || j + 1 >= rows.length) { i = j; continue; }
      const v = P(rows[i], ix, B + "reading.velocity"), sp = Math.hypot(v.x, v.z); if (sp < 0.5) { i = j; continue; } const ux = v.x / sp, uz = v.z / sp;
      const rel = (k) => { const f = P(rows[k], ix, V + "foot." + side).position, c = P(rows[k], ix, B + "reading.centre"); return (f.x - c.x) * ux + (f.z - c.z) * uz; };
      let peak = 0; for (let k = i + 1; k <= j; k++) peak = Math.max(peak, (rel(k) - rel(k - 1)) / (rows[k][0] - rows[k - 1][0]));
      S.push({ sp, T, peak, from: rel(i), to: rel(j + 1) }); i = j; } } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(2) : "-"; };
for (const [a, b] of [[1, 1.5], [1.5, 2], [2, 2.5], [2.5, 3.5], [3.5, 9]]) { const x = S.filter((q) => q.sp >= a && q.sp < b); if (!x.length) continue;
  console.log(`${a}-${b} m/s: ${x.length} swings, aloft ${med(x.map(q => q.T))} s, from ${med(x.map(q => q.from))} to ${med(x.map(q => q.to))} m, peak ${med(x.map(q => q.peak))} m/s past the body`); }
