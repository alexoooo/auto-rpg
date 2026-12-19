// The landing foot over the last 0.15 s before its first touch (touch cut), stances beginning at lo-hi m/s: its segment against
// the hip along the travel (m), its height over the floor (m), its pitch (deg, - toes down), means at each 25 ms.
const path = require("path"); const all = require(path.resolve(process.argv[2])); const lo = +(process.argv[3] ?? 2.3), hi = +(process.argv[4] ?? 3.2);
const B = "body.mind.layers.motor.balance.reading", V = "body.mind.layers.view"; const D = 180 / Math.PI;
const fwd = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
const offs = [0.4, 0.35, 0.3, 0.25, 0.2, 0.15, 0.1, 0.05, 0]; const acc = offs.map(() => ({ a: 0, h: 0, p: 0, va: 0, n: 0 }));
for (const t of Object.values(all)) {
  const ix = (p) => t.paths.indexOf(p) + 1; const P = (r, p) => { const v = r[ix(p)]; try { return typeof v === "string" ? JSON.parse(v) : v; } catch { return v; } };
  const rows = t.rows.map((r) => ({ t: r[0], v: P(r, B + ".velocity"), hip: P(r, V + ".segments.lowerTrunk.position"), L: P(r, V + ".segments.foot.left"), R: P(r, V + ".segments.foot.right"),
    tL: P(r, B + ".ends.foot.left.touching"), tR: P(r, B + ".ends.foot.right.touching") })).filter((x) => x.v && x.hip && x.L?.position && x.R?.position);
  const floor = Math.min(...rows.map((r) => Math.min(r.L.position.y, r.R.position.y)));
  for (const s of ["L", "R"]) for (let i = 10; i < rows.length; i++) {
    const T = "t" + s; if (!rows[i][T]) continue; let off = true; for (let k = i - 1; k >= 0 && rows[i].t - rows[k].t <= 0.08; k--) if (rows[k][T]) { off = false; break; } if (!off) continue;
    const sp = Math.hypot(rows[i].v.x, rows[i].v.z); if (sp < lo || sp > hi) continue; const ux = rows[i].v.x / sp, uz = rows[i].v.z / sp;
    offs.forEach((o, q) => { let k = i; while (k > 0 && rows[i].t - rows[k].t < o - 1e-6) k--; const r = rows[k], r0 = rows[Math.max(k - 1, 0)];
      acc[q].a += (r[s].position.x - r.hip.x) * ux + (r[s].position.z - r.hip.z) * uz; acc[q].h += r[s].position.y - floor;
      acc[q].va += ((r[s].position.x - r0[s].position.x) * ux + (r[s].position.z - r0[s].position.z) * uz) / Math.max(r.t - r0.t, 1e-3);
      acc[q].p += Math.asin(Math.max(-1, Math.min(1, fwd(r[s].rotation)[1]))) * D; acc[q].n++; });
  }
}
console.log("s before touch " + offs.map((o) => o.toFixed(3).padStart(7)).join(""));
for (const [k, name] of [["a", "foot - hip m"], ["h", "foot height m"], ["va", "foot fwd m/s"], ["p", "foot pitch"]]) console.log(name.padEnd(15) + acc.map((x) => (x[k] / x.n).toFixed(2).padStart(7)).join(""));
console.log("n", acc[0].n);
