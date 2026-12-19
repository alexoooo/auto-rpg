// Mean hip flexion torque (N m, + flexes) of the bearing hip and the swinging hip at each tenth of a stance at lo-hi m/s,
// with the trunk's lean (deg, + forward); contact on the sole's lowest point within 2 cm.
const footLow = (f) => { const { x, y, z, w } = f.rotation; const ay = 2 * (y * z + w * x); return f.position.y + Math.min(0.2 * ay, -0.08 * ay); };
const axisUp = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
const path = require("path"); const all = require(path.resolve(process.argv[2])); const lo = +(process.argv[3] ?? 2), hi = +(process.argv[4] ?? 3.5);
const V = "body.mind.layers.view"; const N = 10; const acc = Array.from({ length: N + 1 }, () => ({ b: 0, s: 0, p: 0 })); let n = 0;
for (const t of Object.values(all)) {
  const ix = (p) => t.paths.indexOf(p) + 1; const P = (r, p) => { const v = r[ix(p)]; try { return typeof v === "string" ? JSON.parse(v) : v; } catch { return v; } };
  const rows = t.rows.map((r) => ({ t: r[0], r, hip: P(r, V + ".segments.lowerTrunk.position"), q: P(r, V + ".segments.lowerTrunk.rotation"), L: P(r, V + ".segments.foot.left"), R: P(r, V + ".segments.foot.right") })).filter((x) => x.hip && x.q && x.L?.position && x.R?.position);
  const floor = {}; for (const s of ["L", "R"]) { const ys = rows.map((r) => footLow(r[s])).sort((a, b) => a - b); floor[s] = ys[Math.floor(ys.length * 0.05)]; }
  for (const s of ["L", "R"]) for (let i = 1; i < rows.length; i++) {
    const on = (r) => footLow(r[s]) < floor[s] + 0.02; if (!(on(rows[i]) && !on(rows[i - 1]))) continue;
    let j = i; while (j + 1 < rows.length && on(rows[j + 1])) j++; if (j - i < 4 || j + 1 >= rows.length) continue;
    const a = rows[i], b = rows[j]; const dx = b.hip.x - a.hip.x, dz = b.hip.z - a.hip.z, d = Math.hypot(dx, dz), dur = b.t - a.t; if (d / dur < lo || d / dur > hi || dur > 0.4) continue;
    const ux = dx / d, uz = dz / d; n++;
    const bc = s === "L" ? 16 : 29, sc = s === "L" ? 29 : 16;
    for (let k = 0; k <= N; k++) { const tt = a.t + dur * k / N; let m = i; while (m + 1 <= j && rows[m + 1].t <= tt) m++; const r = rows[m];
      const u = axisUp(r.q); acc[k].p += Math.atan2(u[0] * ux + u[2] * uz, Math.abs(u[1])) * 57.3 * (u[1] < 0 ? -1 : 1);
      acc[k].b += +P(r.r, "body.muscles.pulled." + bc); acc[k].s += +P(r.r, "body.muscles.pulled." + sc); }
  }
}
console.log("stances", n);
console.log("tenth        " + acc.map((_, k) => String(k).padStart(6)).join(""));
console.log("bearing hip  " + acc.map((a) => (a.b / n).toFixed(0).padStart(6)).join(""));
console.log("swinging hip " + acc.map((a) => (a.s / n).toFixed(0).padStart(6)).join(""));
console.log("trunk lean   " + acc.map((a) => (a.p / n).toFixed(1).padStart(6)).join(""));
