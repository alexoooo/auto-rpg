// Running touchdowns from flight by speed: the landing sole's middle ahead of the centre, the centre's height, the leg's length.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const S = [];
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; if (!ix(B + "reading.ends.foot.left.middle")) continue;
  const n = (r) => ["left", "right"].filter((sd) => P(r, ix, B + "reading.ends.foot." + sd + ".touching"));
  for (let i = 3; i < rows.length; i++) { const a = n(rows[i]); if (a.length !== 1 || n(rows[i - 1]).length || n(rows[i - 2]).length) continue; if (P(rows[i], ix, B + "step.running") === false) continue;
    const c = P(rows[i], ix, B + "reading.centre"); if (c.y < 0.75) continue; const v = P(rows[i], ix, B + "reading.velocity"), sp = Math.hypot(v.x, v.z); const f = P(rows[i], ix, B + "reading.ends.foot." + a[0] + ".middle");
    const ahead = ((f.x - c.x) * v.x + (f.z - c.z) * v.z) / sp; S.push({ sp, ahead, y: c.y, leg: Math.hypot(f.x - c.x, f.y - c.y, f.z - c.z) }); } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(3) : "-"; };
for (const [a, b] of [[1.5, 2], [2, 2.5], [2.5, 3.5], [3.5, 9]]) { const x = S.filter((q) => q.sp >= a && q.sp < b); if (!x.length) continue;
  console.log(`${a}-${b} m/s: ${x.length} touchdowns; sole ${med(x.map(q => q.ahead))} ahead, centre ${med(x.map(q => q.y))}, leg ${med(x.map(q => q.leg))}`); }
