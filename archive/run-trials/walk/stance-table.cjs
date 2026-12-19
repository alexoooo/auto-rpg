// Each stance (a foot's contact) at 2.6-3.3 m/s: its geometry, heights, angles, vertical speeds, the bearing leg's effort, the trunk's pitch.
const footLow = (f) => { const { x, y, z, w } = f.rotation; const ay = 2 * (y * z + w * x); return f.position.y + Math.min(0.2 * ay, -0.08 * ay); };
const path = require("path"); const all = require(path.resolve(process.argv[2])); const lo = +(process.argv[3] ?? 2.6), hi = +(process.argv[4] ?? 3.3);
const B = "body.mind.layers.motor.balance", V = "body.mind.layers.view", M = "body.muscles";
const D = 57.2958; const CH = { left: [16, 19, 20], right: [29, 32, 33] };
const axisUp = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
const fwd = (q) => { const { x, y, z, w } = q; return [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)]; };
const out = [];
for (const [id, t] of Object.entries(all)) {
  const ix = (p) => t.paths.indexOf(p) + 1; const P = (r, p) => { const v = r[ix(p)]; if (typeof v !== "string") return v; try { return JSON.parse(v); } catch { return v; } };
  const rows = t.rows.map((r) => ({ t: r[0], hip: P(r, V + ".segments.lowerTrunk.position"), q: P(r, V + ".segments.lowerTrunk.rotation"),
    L: P(r, V + ".segments.foot.left"), R: P(r, V + ".segments.foot.right"), r })).filter((x) => x.hip && x.q && x.L?.position && x.R?.position);
  for (let i = 1; i < rows.length; i++) { const a = rows[Math.max(i - 2, 0)], b = rows[i]; const dt = b.t - a.t;
    b.v = [(b.hip.x - a.hip.x) / dt, (b.hip.y - a.hip.y) / dt, (b.hip.z - a.hip.z) / dt]; }
  rows[0].v = rows[1].v;
  const floor = {}; for (const s of ["L", "R"]) { const ys = rows.map((r) => footLow(r[s])).sort((a, b) => a - b); floor[s] = ys[Math.floor(ys.length * 0.05)]; }
  const raw = (r, s) => footLow(r[s]) < floor[s] + 0.02;
  // a contact's gaps under 0.04 s are the same contact
  const merged = {}; for (const s of ["L", "R"]) { const m = rows.map((r) => raw(r, s)); let last = -1;
    for (let i = 0; i < m.length; i++) if (m[i]) { if (last >= 0 && rows[i].t - rows[last].t < 0.04) for (let k = last + 1; k < i; k++) m[k] = true; last = i; }
    merged[s] = m; }
  rows.forEach((r, i) => { r.on = { L: merged.L[i], R: merged.R[i] }; });
  const on = (r, s) => r.on[s];
  for (const s of ["L", "R"]) {
    const side = s === "L" ? "left" : "right"; const o = s === "L" ? "R" : "L";
    for (let i = 1; i < rows.length; i++) {
      if (!(on(rows[i], s) && !on(rows[i - 1], s))) continue;
      let j = i; while (j + 1 < rows.length && on(rows[j + 1], s)) j++;
      const st = rows.slice(i, j + 1); if (st.length < 3) continue;
      const mid = st[Math.floor(st.length / 2)]; const sp = Math.hypot(mid.v[0], mid.v[2]); if (sp < lo || sp > hi) continue;
      const ux = mid.v[0] / sp, uz = mid.v[2] / sp;
      const along = (r) => (r[s].position.x - r.hip.x) * ux + (r[s].position.z - r.hip.z) * uz;
      const ang = (r, j2) => P(r.r, V + ".angles." + j2 + "." + side + (j2 === "ankle" ? " dorsiflexion" : " flexion")) * D;
      const pitch = (r) => { const u = axisUp(r.q); return Math.atan2(u[0] * ux + u[2] * uz, Math.abs(u[1])) * D * (u[1] < 0 ? -1 : 1); };
      const heel = (r) => { const f = fwd(r[s].rotation); return Math.atan2(-f[1], Math.hypot(f[0], f[2])) * D; };
      // the other foot's next landing after take-off: the flight
      let k = j + 1; while (k < rows.length && !on(rows[k], o) && !on(rows[k], s)) k++;
      const flight = k < rows.length ? rows[k].t - rows[j].t : NaN;
      const eff = CH[side].map((c) => { let am = 0, a2 = 0, pm = 0; for (const r of st) { const a = +P(r.r, M + ".activation." + c); const pu = Math.abs(+P(r.r, M + ".pulled." + c)); const ce = Math.abs(+P(r.r, M + ".ceiling." + c)) || 1; am += a / st.length; a2 = Math.max(a2, a); pm = Math.max(pm, pu / ce); } return [am, a2, pm]; });
      const knees = st.map((r) => ang(r, "knee"));
      const hy = st.map((r) => r.hip.y);
      out.push({ id: id.slice(0, 4), side: s, t: st[0].t, dur: st.at(-1).t - st[0].t, sp, ahead: along(st[0]), behind: -along(st.at(-1)),
        hLand: hy[0], hMin: Math.min(...hy), hOff: hy.at(-1), kLand: knees[0], kMax: Math.max(...knees), kOff: knees.at(-1),
        aLand: ang(st[0], "ankle"), aOff: ang(st.at(-1), "ankle"), heelOff: heel(st.at(-1)),
        vyLand: st[0].v[1], vyOff: st.at(-1).v[1], flight, eff, pLand: pitch(st[0]), pMid: pitch(mid), pOff: pitch(st.at(-1)) });
    }
  }
}
const f = (x, n = 2) => Number.isFinite(x) ? x.toFixed(n) : "-";
const mean = (k) => out.reduce((a, o) => a + (typeof k === "function" ? k(o) : o[k]), 0) / out.length;
console.log("stances", out.length, "at", lo, "-", hi, "m/s");
const rows = [["speed m/s", "sp"], ["stance s", "dur"], ["sole ahead of hip at landing m", "ahead"], ["sole behind hip at take-off m", "behind"],
  ["contact length m", (o) => o.ahead + o.behind], ["hip height landing m", "hLand"], ["hip height lowest m", "hMin"], ["hip height take-off m", "hOff"],
  ["knee at landing deg", "kLand"], ["knee most deg", "kMax"], ["knee at take-off deg", "kOff"], ["ankle at landing deg", "aLand"], ["ankle at take-off deg", "aOff"],
  ["heel rise at take-off deg", "heelOff"], ["vy landing m/s", "vyLand"], ["vy take-off m/s", "vyOff"], ["flight after s", (o) => Number.isFinite(o.flight) ? o.flight : 0],
  ["hip act mean/peak", (o) => o.eff[0][0]], ["hip act peak", (o) => o.eff[0][1]], ["hip pull/ceiling peak", (o) => o.eff[0][2]],
  ["knee act mean", (o) => o.eff[1][0]], ["knee act peak", (o) => o.eff[1][1]], ["knee pull/ceiling peak", (o) => o.eff[1][2]],
  ["ankle act mean", (o) => o.eff[2][0]], ["ankle act peak", (o) => o.eff[2][1]], ["ankle pull/ceiling peak", (o) => o.eff[2][2]],
  ["trunk pitch landing deg (+ fwd)", "pLand"], ["trunk pitch mid deg", "pMid"], ["trunk pitch take-off deg", "pOff"]];
for (const [name, k] of rows) console.log(name.padEnd(34), f(mean(k)));
if (process.argv[5]) for (const o of out) console.log(o.id, o.side, f(o.t), f(o.dur), f(o.sp), f(o.ahead), f(o.behind), f(o.hLand), f(o.hMin), f(o.kLand, 0), f(o.kMax, 0), f(o.vyLand), f(o.pLand, 0), f(o.pOff, 0));
