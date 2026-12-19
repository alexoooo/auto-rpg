// At each take-off (a sole leaving the ground, height cut, both then off), the other foot's lowest end against the centre along the travel, m,
// and its speed against the ground along the travel, m/s, at lo-hi m/s; then the same at its own landing.
const path = require("path"); const all = require(path.resolve(process.argv[2])); const lo = +(process.argv[3] ?? 2), hi = +(process.argv[4] ?? 3.5);
const fwd = (q) => { const { x, y, z, w } = q; return { x: 2 * (x * z + w * y), y: 2 * (y * z + w * x), z: 1 - 2 * (x * x + y * y) }; };
const low = (f) => { const a = fwd(f.rotation); const d = a.y < 0 ? 0.2 : -0.08; return { x: f.position.x + d * a.x, y: f.position.y + d * a.y, z: f.position.z + d * a.z }; };
const B = "body.mind.layers.motor.balance.reading", V = "body.mind.layers.view"; const off = [], offV = [], gap = [];
for (const t of Object.values(all)) {
  const ix = (p) => t.paths.indexOf(p) + 1; const P = (r, p) => { const v = r[ix(p)]; try { return typeof v === "string" ? JSON.parse(v) : v; } catch { return v; } };
  const rows = t.rows.map((r) => ({ t: r[0], c: P(r, B + ".centre"), v: P(r, B + ".velocity"), L: P(r, V + ".segments.foot.left"), R: P(r, V + ".segments.foot.right") })).filter((x) => x.c && x.v && x.L?.position && x.R?.position);
  const floor = {}; for (const s of ["L", "R"]) { const ys = rows.map((r) => low(r[s]).y).sort((a, b) => a - b); floor[s] = ys[Math.floor(ys.length * 0.05)]; }
  const on = (r, s) => low(r[s]).y < floor[s] + 0.01;
  for (const s of ["L", "R"]) { const o = s === "L" ? "R" : "L"; for (let i = 3; i < rows.length - 1; i++) {
    const b = rows[i], a = rows[i - 1]; if (!(on(a, s) && !on(b, s) && !on(rows[i + 1], s) && !on(b, o))) continue;
    const sp = Math.hypot(b.v.x, b.v.z); if (sp < lo || sp > hi) continue; const ux = b.v.x / sp, uz = b.v.z / sp;
    const p = low(b[o]), q = low(a[o]); off.push((p.x - b.c.x) * ux + (p.z - b.c.z) * uz); offV.push(((p.x - q.x) * ux + (p.z - q.z) * uz) / (b.t - a.t));
    let j = i; while (j < rows.length && !on(rows[j], o)) j++; if (j < rows.length) gap.push(rows[j].t - b.t);
  } }
}
const m = (a) => (a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) + " (" + a.length + ")" : "-");
console.log("at take-off, the other foot from the centre m", m(off), "| its speed m/s", m(offV), "| then its landing in s", m(gap));
