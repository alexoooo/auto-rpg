// The landing sole's speed at touchdown (its lowest point's), down and along the travel against the ground, at lo-hi m/s.
const footLow = (f) => { const { x, y, z, w } = f.rotation; const ay = 2 * (y * z + w * x); return f.position.y + Math.min(0.2 * ay, -0.08 * ay); };
const path = require("path"); const all = require(path.resolve(process.argv[2])); const lo = +(process.argv[3] ?? 2), hi = +(process.argv[4] ?? 3.5);
const V = "body.mind.layers.view"; const down = [], along = [];
for (const t of Object.values(all)) {
  const ix = (p) => t.paths.indexOf(p) + 1; const P = (r, p) => { const v = r[ix(p)]; try { return typeof v === "string" ? JSON.parse(v) : v; } catch { return v; } };
  const rows = t.rows.map((r) => ({ t: r[0], hip: P(r, V + ".segments.lowerTrunk.position"), L: P(r, V + ".segments.foot.left"), R: P(r, V + ".segments.foot.right") })).filter((x) => x.hip && x.L?.position && x.R?.position);
  const floor = {}; for (const s of ["L", "R"]) { const ys = rows.map((r) => footLow(r[s])).sort((a, b) => a - b); floor[s] = ys[Math.floor(ys.length * 0.05)]; }
  for (const s of ["L", "R"]) for (let i = 3; i < rows.length; i++) {
    const on = (r) => footLow(r[s]) < floor[s] + 0.01;
    if (!(on(rows[i]) && !on(rows[i - 1]) && !on(rows[i - 2]) && !on(rows[i - 3]))) continue;
    const a = rows[i - 2], b = rows[i]; const dt = b.t - a.t;
    const hx = b.hip.x - rows[i - 6 >= 0 ? i - 6 : 0].hip.x, hz = b.hip.z - rows[i - 6 >= 0 ? i - 6 : 0].hip.z; const n = Math.hypot(hx, hz) || 1;
    const sp = n / (b.t - rows[i - 6 >= 0 ? i - 6 : 0].t); if (sp < lo || sp > hi) continue;
    down.push((footLow(b[s]) - footLow(a[s])) / dt);
    along.push(((b[s].position.x - a[s].position.x) * hx / n + (b[s].position.z - a[s].position.z) * hz / n) / dt);
  }
}
const m = (a) => (a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) + " (" + a.length + ")" : "-");
console.log("sole at touchdown, m/s: down", m(down), "| along the travel", m(along));
