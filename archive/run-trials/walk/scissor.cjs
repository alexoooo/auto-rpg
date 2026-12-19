// Through each flight (no foot within 3.5 cm of its floor) at 2.0-3.5 m/s: each foot's speed along the travel against the hip's,
const footLow = (f) => { const { x, y, z, w } = f.rotation; const ay = 2 * (y * z + w * x); return f.position.y + Math.min(0.2 * ay, -0.08 * ay); };
// at the flight's start, middle and end: the landing foot (the next down) and the trailing one.
const path = require("path"); const all = require(path.resolve(process.argv[2]));
const V = "body.mind.layers.view"; const res = { land: [[], [], []], trail: [[], [], []], dur: [] };
for (const [id, t] of Object.entries(all)) {
  const ix = (p) => t.paths.indexOf(p) + 1; const P = (r, p) => { const v = r[ix(p)]; if (typeof v !== "string") return v; try { return JSON.parse(v); } catch { return v; } };
  const rows = t.rows.map((r) => ({ t: r[0], hip: P(r, V + ".segments.lowerTrunk.position"), L: P(r, V + ".segments.foot.left"), R: P(r, V + ".segments.foot.right") }))
    .filter((x) => x.hip && x.L?.position && x.R?.position);
  const floor = {}; for (const s of ["L", "R"]) { const ys = rows.map((r) => footLow(r[s])).sort((a, b) => a - b); floor[s] = ys[Math.floor(ys.length * 0.05)]; }
  const on = (r, s) => footLow(r[s]) < floor[s] + 0.02;
  for (let i = 2; i < rows.length; i++) { const a = rows[i - 2], b = rows[i], dt = b.t - a.t;
    b.vh = [(b.hip.x - a.hip.x) / dt, (b.hip.z - a.hip.z) / dt]; b.vf = {};
    for (const s of ["L", "R"]) b.vf[s] = [(b[s].position.x - a[s].position.x) / dt, (b[s].position.z - a[s].position.z) / dt]; }
  for (let i = 3; i < rows.length; i++) {
    if (!(!on(rows[i], "L") && !on(rows[i], "R") && (on(rows[i - 1], "L") || on(rows[i - 1], "R")))) continue;
    const off = on(rows[i - 1], "L") ? "L" : "R"; let j = i; while (j + 1 < rows.length && !on(rows[j + 1], "L") && !on(rows[j + 1], "R")) j++;
    if (j + 1 >= rows.length) continue; const down = on(rows[j + 1], "L") ? "L" : "R"; if (down === off) continue;
    const fl = rows.slice(i, j + 1); if (fl.length < 3 || fl.at(-1).t - fl[0].t > 0.3) continue; const sp = Math.hypot(...fl[0].vh); if (sp < 2 || sp > 3.5) continue;
    const ux = fl[0].vh[0] / sp, uz = fl[0].vh[1] / sp;
    [fl[0], fl[Math.floor(fl.length / 2)], fl.at(-1)].forEach((r, k) => {
      const rel = (s) => (r.vf[s][0] - r.vh[0]) * ux + (r.vf[s][1] - r.vh[1]) * uz;
      res.land[k].push(rel(down)); res.trail[k].push(rel(off)); });
    res.dur.push(fl.at(-1).t - fl[0].t);
  }
}
const m = (a) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2);
console.log("flights", res.dur.length, "mean", m(res.dur), "s; foot speed against the hip along the travel, m/s (+ forward), start / middle / end");
console.log("landing foot ", res.land.map(m).join(" / ")); console.log("trailing foot", res.trail.map(m).join(" / "));
