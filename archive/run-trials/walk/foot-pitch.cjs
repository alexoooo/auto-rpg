// The bearing foot's pitch (deg, + toe up) at tenths of each single stance at lo-hi m/s (height cut on the lowest end).
const path = require("path"); const all = require(path.resolve(process.argv[2])); const lo = +(process.argv[3] ?? 1.8), hi = +(process.argv[4] ?? 3.5);
const fwd = (q) => { const { x, y, z, w } = q; return { x: 2 * (x * z + w * y), y: 2 * (y * z + w * x), z: 1 - 2 * (x * x + y * y) }; };
const low = (f) => { const a = fwd(f.rotation); const d = a.y < 0 ? 0.2 : -0.08; return f.position.y + d * a.y; };
const pitch = (f) => { const a = fwd(f.rotation); return -Math.atan2(a.y, Math.hypot(a.x, a.z)) * 57.3; };
const B = "body.mind.layers.motor.balance.reading", V = "body.mind.layers.view"; const tenths = Array.from({ length: 11 }, () => []);
for (const t of Object.values(all)) {
  const ix = (p) => t.paths.indexOf(p) + 1; const P = (r, p) => { const v = r[ix(p)]; try { return typeof v === "string" ? JSON.parse(v) : v; } catch { return v; } };
  const rows = t.rows.map((r) => ({ t: r[0], v: P(r, B + ".velocity"), L: P(r, V + ".segments.foot.left"), R: P(r, V + ".segments.foot.right") })).filter((x) => x.v && x.L?.position && x.R?.position);
  const floor = {}; for (const s of ["L", "R"]) { const ys = rows.map((r) => low(r[s])).sort((a, b) => a - b); floor[s] = ys[Math.floor(ys.length * 0.05)]; }
  const on = (r, s) => low(r[s]) < floor[s] + 0.015;
  for (const s of ["L", "R"]) { const o = s === "L" ? "R" : "L"; let i = 1;
    while (i < rows.length - 1) { if (!(on(rows[i], s) && !on(rows[i - 1], s) && !on(rows[i], o))) { i++; continue; }
      let j = i; while (j < rows.length - 1 && on(rows[j], s) && !on(rows[j], o)) j++;
      const sp = Math.hypot(rows[i].v.x, rows[i].v.z); if (j - i >= 4 && sp >= lo && sp <= hi && !on(rows[j], o)) for (let k = 0; k <= 10; k++) tenths[k].push(pitch(rows[i + Math.round(k * (j - 1 - i) / 10)][s]));
      i = j + 1; } }
}
console.log(`stances ${tenths[0].length} foot pitch (+ toe up) ` + tenths.map((a) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1)).join(" "));
