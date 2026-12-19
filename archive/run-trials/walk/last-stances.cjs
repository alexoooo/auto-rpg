// Per trial: the stances (touch cut, 40 ms bounces merged) in the 1.2 s before the trunk first passes 35 deg while running:
// side, start, length, speed, foot from hip at first and last touch, trunk lean (+ fwd) at first and last touch, the step's owner.
const path = require("path"); const all = require(path.resolve(process.argv[2]));
const B = "body.mind.layers.motor.balance", V = "body.mind.layers.view";
const axisUp = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
for (const [id, t] of Object.entries(all)) {
  const ix = (p) => t.paths.indexOf(p) + 1; const P = (r, p) => { const v = r[ix(p)]; try { return typeof v === "string" && /^[\[{]/.test(v) ? JSON.parse(v) : v; } catch { return v; } };
  const rows = t.rows.map((r) => ({ t: r[0], v: P(r, B + ".reading.velocity"), hip: P(r, V + ".segments.lowerTrunk.position"), q: P(r, V + ".segments.lowerTrunk.rotation"),
    L: P(r, V + ".segments.foot.left"), R: P(r, V + ".segments.foot.right"), tL: P(r, B + ".reading.ends.foot.left.touching"), tR: P(r, B + ".reading.ends.foot.right.touching"),
    run: P(r, B + ".step.running"), whose: P(r, B + ".step.underway.whose") })).filter((x) => x.v && x.hip && x.q && x.L?.position);
  const lean = (r) => { const sp = Math.hypot(r.v.x, r.v.z) || 1; const u = axisUp(r.q); return -Math.atan2(u[0] * r.v.x / sp + u[2] * r.v.z / sp, Math.abs(u[1])) * 57.3; };
  const end = rows.findIndex((r) => Math.acos(Math.min(1, Math.abs(axisUp(r.q)[1]))) * 57.3 > 35 && Math.hypot(r.v.x, r.v.z) > 0.8);
  if (end < 0) { console.log(id, "no fall"); continue; }
  const out = [];
  for (const s of ["L", "R"]) { const T = "t" + s; let i = 0;
    while (i < end) { if (!rows[i][T] || (i > 0 && rows[i - 1][T])) { i++; continue; }
      let j = i; for (;;) { while (j + 1 < rows.length && rows[j + 1][T]) j++; let k = j + 1; while (k < rows.length && !rows[k][T] && rows[k].t - rows[j].t <= 0.04) k++; if (k < rows.length && rows[k][T] && rows[k].t - rows[j].t <= 0.04) j = k; else break; }
      const a = rows[i], b = rows[j]; if (a.t > rows[end].t - 1.2) { const sp = Math.hypot(a.v.x, a.v.z), ux = a.v.x / sp, uz = a.v.z / sp; const al = (r) => !r[s]?.position ? NaN : (r[s].position.x - r.hip.x) * ux + (r[s].position.z - r.hip.z) * uz;
        out.push(`${s} ${a.t.toFixed(2)} ${(b.t - a.t).toFixed(2)}s ${sp.toFixed(1)}m/s ${al(a).toFixed(2)}>${al(b).toFixed(2)} lean ${lean(a).toFixed(0)}>${lean(b).toFixed(0)} ${a.run ? "run" : "walk"}/${a.whose}`); }
      i = j + 1; } }
  out.sort((x, y) => parseFloat(x.slice(2)) - parseFloat(y.slice(2)));
  console.log(`== ${id} falls at ${rows[end].t.toFixed(2)} (${rows[end].run ? "running" : "walking"}, lean ${lean(rows[end]).toFixed(0)})`); for (const o of out) console.log("  " + o);
}
