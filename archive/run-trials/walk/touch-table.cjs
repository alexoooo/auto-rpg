// Stances by the ground's touch (`reading.ends.foot.*.touching`, gaps up to 40 ms merged) beginning above lo m/s: the foot
// (its segment) against the hip (lowerTrunk) along the travel at first and last touch, m; at last touch the hip's height over
// the floor, knee and ankle (deg) and the foot's pitch (deg, - toes down), and which end it leaves on.
const path = require("path"); const all = require(path.resolve(process.argv[2])); const lo = +(process.argv[3] ?? 2.3), hi = +(process.argv[4] ?? 9);
const B = "body.mind.layers.motor.balance.reading", V = "body.mind.layers.view";
const fwd = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
const out = []; const D = 180 / Math.PI;
for (const [id, t] of Object.entries(all)) {
  const ix = (p) => t.paths.indexOf(p) + 1; const P = (r, p) => { const v = r[ix(p)]; try { return typeof v === "string" ? JSON.parse(v) : v; } catch { return v; } };
  const rows = t.rows.map((r) => ({ t: r[0], v: P(r, B + ".velocity"), hip: P(r, V + ".segments.lowerTrunk.position"),
    L: P(r, V + ".segments.foot.left"), R: P(r, V + ".segments.foot.right"), tL: P(r, B + ".ends.foot.left.touching"), tR: P(r, B + ".ends.foot.right.touching"),
    kL: P(r, V + ".angles.knee.left flexion"), kR: P(r, V + ".angles.knee.right flexion"), aL: P(r, V + ".angles.ankle.left dorsiflexion"), aR: P(r, V + ".angles.ankle.right dorsiflexion") }))
    .filter((x) => x.v && x.hip && x.L?.position && x.R?.position);
  const floor = Math.min(...rows.map((r) => Math.min(r.L.position.y, r.R.position.y)));
  for (const s of ["L", "R"]) {
    const T = "t" + s; let i = 0;
    while (i < rows.length) {
      if (!rows[i][T] || (i > 0 && rows[i - 1][T])) { i++; continue; }
      let j = i; for (;;) { while (j + 1 < rows.length && rows[j + 1][T]) j++; let k = j + 1; while (k < rows.length && !rows[k][T] && rows[k].t - rows[j].t <= 0.04) k++; if (k < rows.length && rows[k][T] && rows[k].t - rows[j].t <= 0.04) j = k; else break; }
      const a = rows[i], b = rows[j]; const sp = Math.hypot(a.v.x, a.v.z);
      if (sp >= lo && sp <= hi && b.t - a.t > 0.03 && b.t - a.t < 0.6) {
        const ux = a.v.x / sp, uz = a.v.z / sp; const along = (r) => (r[s].position.x - r.hip.x) * ux + (r[s].position.z - r.hip.z) * uz;
        const pitch = Math.asin(Math.max(-1, Math.min(1, fwd(b[s].rotation)[1]))) * D;
        out.push({ id, s, t: a.t, dur: b.t - a.t, sp, first: along(a), last: along(b), hip: b.hip.y - floor, knee: b["k" + s] * D, ankle: b["a" + s] * D, pitch,
          pitch0: Math.asin(Math.max(-1, Math.min(1, fwd(a[s].rotation)[1]))) * D });
      }
      i = j + 1;
    }
  }
}
const m = (k) => (out.reduce((x, o) => x + o[k], 0) / out.length).toFixed(2);
console.log(`stances ${out.length} from ${lo} m/s: speed ${m("sp")}, stance ${m("dur")} s; foot from hip at first touch ${m("first")}, last ${m("last")} m; at last touch hip ${m("hip")} m, knee ${m("knee")}, ankle ${m("ankle")}, foot pitch ${m("pitch")} (first touch ${m("pitch0")}); leaves on toes ${out.filter((o) => o.pitch < -5).length}, flat ${out.filter((o) => Math.abs(o.pitch) <= 5).length}, heel ${out.filter((o) => o.pitch > 5).length}`);
if (process.argv[5]) for (const o of out.sort((p, q) => p.id.localeCompare(q.id) || p.t - q.t)) console.log(o.id.slice(0, 4), o.s, o.t.toFixed(2), o.dur.toFixed(3), o.sp.toFixed(2), o.first.toFixed(2), o.last.toFixed(2), o.hip.toFixed(2), o.knee.toFixed(0), o.ankle.toFixed(0), o.pitch0.toFixed(0), o.pitch.toFixed(0));
