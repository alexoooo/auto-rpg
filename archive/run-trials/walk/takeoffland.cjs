// Running stances at lo+ m/s that end in a flight and a landing on the other foot: the take-off's rise (m/s), height and speed,
// the flight's time, and the next landing's place ahead and centre height; binned by the take-off rise, with the correlations.
const all = require(require("path").resolve(process.argv[2])); const lo = +(process.argv[3] ?? 1.5); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const S = [];
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => !!P(r, ix, B + "reading.ends.foot." + sd + ".touching");
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 1; i < rows.length; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue; let j = i; while (j + 1 < rows.length && on(rows[j + 1], sd)) j++;
    // take-off at j+1; the landing: the first frame on which `ot` touches after a flight of at least 2 frames with neither.
    let k = j + 1; while (k < rows.length && !on(rows[k], ot) && !on(rows[k], sd)) k++; if (k >= rows.length || !on(rows[k], ot) || k - j < 3) { i = j; continue; }
    const v0 = P(rows[j], ix, B + "reading.velocity"), c0 = P(rows[j], ix, B + "reading.centre"), sp = Math.hypot(v0.x, v0.z); if (sp < lo || c0.y < 0.8) { i = j; continue; }
    const c1 = P(rows[k], ix, B + "reading.centre"), v1 = P(rows[k], ix, B + "reading.velocity"), m = P(rows[k], ix, B + "reading.ends.foot." + ot + ".middle"); if (!m) { i = j; continue; }
    S.push({ rise: v0.y, h0: c0.y, sp, flight: rows[k][0] - rows[j][0], ahead: ((m.x - c1.x) * v1.x + (m.z - c1.z) * v1.z) / Math.hypot(v1.x, v1.z), h1: c1.y, stance: rows[j][0] - rows[i][0] }); i = j; } }
const corr = (a, b) => { const n = a.length, ma = a.reduce((x, y) => x + y) / n, mb = b.reduce((x, y) => x + y) / n; let s = 0, sa = 0, sb = 0; for (let q = 0; q < n; q++) { s += (a[q] - ma) * (b[q] - mb); sa += (a[q] - ma) ** 2; sb += (b[q] - mb) ** 2; } return (s / Math.sqrt(sa * sb)).toFixed(2); };
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[s.length >> 1].toFixed(3); };
for (const [lo2, hi2] of [[-9, 0.3], [0.3, 0.5], [0.5, 0.7], [0.7, 9]]) { const x = S.filter((q) => q.rise >= lo2 && q.rise < hi2); if (!x.length) continue;
  console.log(`rise ${lo2}..${hi2}: ${x.length}; stance ${med(x.map((q) => q.stance))} s, take-off height ${med(x.map((q) => q.h0))}, flight ${med(x.map((q) => q.flight))} s, lands ${med(x.map((q) => q.ahead))} ahead at ${med(x.map((q) => q.h1))}`); }
const f = (k) => S.map((q) => q[k]);
console.log(`${S.length} flights; corr(rise, flight) ${corr(f("rise"), f("flight"))}, corr(flight, ahead) ${corr(f("flight"), f("ahead"))}, corr(rise, ahead) ${corr(f("rise"), f("ahead"))}, corr(stance, rise) ${corr(f("stance"), f("rise"))}, corr(h0, ahead) ${corr(f("h0"), f("ahead"))}; spread of ahead (sd) ${Math.sqrt(f("ahead").reduce((a, y) => a + (y - f("ahead").reduce((p, z) => p + z) / S.length) ** 2, 0) / S.length).toFixed(3)}`);
