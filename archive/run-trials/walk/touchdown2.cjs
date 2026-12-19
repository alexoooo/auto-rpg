// The landing foot's lowest end at touchdown (height cut), its speed down and along the travel, at lo-hi m/s; conv picks the axis sign.
const path = require("path"); const all = require(path.resolve(process.argv[2])); const lo = +(process.argv[3] ?? 2), hi = +(process.argv[4] ?? 3.5);
const fwd = (q, c) => { const { x, y, z, w } = q; return { x: 2 * (x * z + c * w * y), y: 2 * (y * z + w * x), z: 1 - 2 * (x * x + y * y) }; };
const V = "body.mind.layers.view"; const out = { 1: { down: [], along: [], dot: [] }, [-1]: { down: [], along: [], dot: [] } };
for (const t of Object.values(all)) {
  const ix = (p) => t.paths.indexOf(p) + 1; const P = (r, p) => { const v = r[ix(p)]; try { return typeof v === "string" ? JSON.parse(v) : v; } catch { return v; } };
  const rows = t.rows.map((r) => ({ t: r[0], hip: P(r, V + ".segments.lowerTrunk.position"), L: P(r, V + ".segments.foot.left"), R: P(r, V + ".segments.foot.right") })).filter((x) => x.hip && x.L?.position && x.R?.position);
  for (const c of [1, -1]) {
    const low = (f) => { const a = fwd(f.rotation, c); const d = a.y < 0 ? 0.2 : -0.08; return { x: f.position.x + d * a.x, y: f.position.y + d * a.y, z: f.position.z + d * a.z, a }; };
    const floor = {}; for (const s of ["L", "R"]) { const ys = rows.map((r) => low(r[s]).y).sort((a, b) => a - b); floor[s] = ys[Math.floor(ys.length * 0.05)]; }
    for (const s of ["L", "R"]) for (let i = 6; i < rows.length; i++) {
      const on = (r) => low(r[s]).y < floor[s] + 0.01;
      if (!(on(rows[i]) && !on(rows[i - 1]) && !on(rows[i - 2]) && !on(rows[i - 3]))) continue;
      const a = rows[i - 2], b = rows[i], h = rows[i - 6]; const dt = b.t - a.t;
      const hx = b.hip.x - h.hip.x, hz = b.hip.z - h.hip.z; const n = Math.hypot(hx, hz) || 1; const sp = n / (b.t - h.t); if (sp < lo || sp > hi) continue;
      const pa = low(a[s]), pb = low(b[s]);
      out[c].down.push((pb.y - pa.y) / dt); out[c].along.push(((pb.x - pa.x) * hx + (pb.z - pa.z) * hz) / n / dt);
      out[c].dot.push((pb.a.x * hx + pb.a.z * hz) / n / Math.hypot(pb.a.x, pb.a.z));
    }
  }
}
const m = (a) => (a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) + " (" + a.length + ")" : "-");
for (const c of [1, -1]) console.log("conv", c, "foot along travel", m(out[c].dot), "| lowest end at touchdown, m/s: down", m(out[c].down), "| along", m(out[c].along));
