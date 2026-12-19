// Per single stance at lo-hi m/s: the pitch the ground's force gives the whole body about its centre, per unit mass,
// m^2/s (+ forward): the force m(a + g) from the centre's velocity, through the bearing foot's lowest end; and the parts
// from the foot's being ahead or behind (vertical force) and below (horizontal force); then the mean stance's split in thirds.
const path = require("path"); const all = require(path.resolve(process.argv[2])); const lo = +(process.argv[3] ?? 1.8), hi = +(process.argv[4] ?? 3.5);
const fwd = (q) => { const { x, y, z, w } = q; return { x: 2 * (x * z + w * y), y: 2 * (y * z + w * x), z: 1 - 2 * (x * x + y * y) }; };
const low = (f) => { const a = fwd(f.rotation); const d = a.y < 0 ? 0.2 : -0.08; return { x: f.position.x + d * a.x, y: f.position.y + d * a.y, z: f.position.z + d * a.z }; };
const B = "body.mind.layers.motor.balance.reading", V = "body.mind.layers.view"; const tot = [], vert = [], hor = [], thirds = [[], [], []];
for (const t of Object.values(all)) {
  const ix = (p) => t.paths.indexOf(p) + 1; const P = (r, p) => { const v = r[ix(p)]; try { return typeof v === "string" ? JSON.parse(v) : v; } catch { return v; } };
  const rows = t.rows.map((r) => ({ t: r[0], c: P(r, B + ".centre"), v: P(r, B + ".velocity"), L: P(r, V + ".segments.foot.left"), R: P(r, V + ".segments.foot.right") })).filter((x) => x.c && x.v && x.L?.position && x.R?.position);
  const floor = {}; for (const s of ["L", "R"]) { const ys = rows.map((r) => low(r[s]).y).sort((a, b) => a - b); floor[s] = ys[Math.floor(ys.length * 0.05)]; }
  const on = (r, s) => low(r[s]).y < floor[s] + 0.015;
  for (const s of ["L", "R"]) { const o = s === "L" ? "R" : "L"; let i = 1;
    while (i < rows.length - 1) {
      if (!(on(rows[i], s) && !on(rows[i - 1], s) && !on(rows[i], o))) { i++; continue; }
      let j = i; while (j < rows.length - 1 && on(rows[j], s) && !on(rows[j], o)) j++;
      if (on(rows[j], o) || j - i < 4) { i = j + 1; continue; }
      const sp = Math.hypot(rows[i].v.x, rows[i].v.z); if (sp < lo || sp > hi) { i = j + 1; continue; }
      const ux = rows[i].v.x / sp, uz = rows[i].v.z / sp; let T = 0, Vt = 0, H = 0; const th = [0, 0, 0];
      for (let k = i; k < j - 1; k++) { const a = rows[k], b = rows[k + 1]; const dt = b.t - a.t;
        const ax = ((b.v.x - a.v.x) * ux + (b.v.z - a.v.z) * uz) / dt, ay = (b.v.y - a.v.y) / dt + 9.81;
        const p = low(a[s]); const d = (p.x - a.c.x) * ux + (p.z - a.c.z) * uz, h = a.c.y - p.y;
        // forward pitch: force up through a foot behind (d < 0) tips forward; force forward below the centre tips back.
        const vt = -d * ay, ht = -h * ax; T += (vt + ht) * dt; Vt += vt * dt; H += ht * dt; th[Math.min(2, Math.floor(3 * (k - i) / (j - 1 - i)))] += (vt + ht) * dt; }
      tot.push(T); vert.push(Vt); hor.push(H); th.forEach((x, q) => thirds[q].push(x)); i = j + 1; } }
}
const m = (a) => (a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(3) : "-");
console.log(`stances ${tot.length}: forward pitch per stance ${m(tot)} (foot fore/aft ${m(vert)}, push below ${m(hor)}); thirds ${thirds.map(m).join(" ")}`);
