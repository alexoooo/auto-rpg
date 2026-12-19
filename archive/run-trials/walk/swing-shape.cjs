// A swing's course: the foot's sole against the hip (along the travel, and its height over the ground) at each tenth of
// its time off the ground (lowest point within 1 cm), averaged over the swings at lo-hi m/s.
const footLow = (f) => { const { x, y, z, w } = f.rotation; const ay = 2 * (y * z + w * x); return f.position.y + Math.min(0.2 * ay, -0.08 * ay); };
const path = require("path"); const all = require(path.resolve(process.argv[2])); const lo = +(process.argv[3] ?? 2), hi = +(process.argv[4] ?? 3.5);
const V = "body.mind.layers.view"; const N = 10; const acc = Array.from({ length: N + 1 }, () => ({ x: 0, y: 0, hy: 0 })); let n = 0, T = 0;
for (const t of Object.values(all)) {
  const ix = (p) => t.paths.indexOf(p) + 1; const P = (r, p) => { const v = r[ix(p)]; try { return typeof v === "string" ? JSON.parse(v) : v; } catch { return v; } };
  const rows = t.rows.map((r) => ({ t: r[0], hip: P(r, V + ".segments.lowerTrunk.position"), L: P(r, V + ".segments.foot.left"), R: P(r, V + ".segments.foot.right") })).filter((x) => x.hip && x.L?.position && x.R?.position);
  const floor = {}; for (const s of ["L", "R"]) { const ys = rows.map((r) => footLow(r[s])).sort((a, b) => a - b); floor[s] = ys[Math.floor(ys.length * 0.05)]; }
  for (const s of ["L", "R"]) for (let i = 1; i < rows.length; i++) {
    const on = (r) => footLow(r[s]) < floor[s] + 0.01; if (!(!on(rows[i]) && on(rows[i - 1]))) continue;
    let j = i; while (j + 1 < rows.length && !on(rows[j + 1])) j++; if (j + 1 >= rows.length) continue;
    const a = rows[i - 1], b = rows[j + 1]; const dur = b.t - a.t; if (dur < 0.15 || dur > 0.7) continue;
    const dx = b.hip.x - a.hip.x, dz = b.hip.z - a.hip.z, d = Math.hypot(dx, dz); if (d / dur < lo || d / dur > hi) continue;
    const ux = dx / d, uz = dz / d; n++; T += dur;
    for (let k = 0; k <= N; k++) { const tt = a.t + dur * k / N; let m = i - 1; while (m + 1 <= j + 1 && rows[m + 1].t <= tt) m++; const r = rows[m];
      acc[k].x += ((r[s].position.x - r.hip.x) * ux + (r[s].position.z - r.hip.z) * uz); acc[k].y += footLow(r[s]) - floor[s]; acc[k].hy += r.hip.y; }
  }
}
console.log("swings", n, "time s", (T / n).toFixed(3));
console.log("tenth  " + acc.map((_, k) => String(k).padStart(6)).join(""));
console.log("along  " + acc.map((a) => (a.x / n).toFixed(2).padStart(6)).join(""));
console.log("height " + acc.map((a) => (a.y / n).toFixed(2).padStart(6)).join(""));
console.log("hip y  " + acc.map((a) => (a.hy / n).toFixed(2).padStart(6)).join(""));
