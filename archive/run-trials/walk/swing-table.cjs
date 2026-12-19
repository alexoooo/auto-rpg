// Each swing (a foot's time off the ground, under 0.8 s) at 2.0-3.5 m/s: its time, hip flexion from/to and peak rate, knee fold, hip effort.
const footLow = (f) => { const { x, y, z, w } = f.rotation; const ay = 2 * (y * z + w * x); return f.position.y + Math.min(0.2 * ay, -0.08 * ay); };
const path = require("path"); const all = require(path.resolve(process.argv[2]));
const V = "body.mind.layers.view", M = "body.muscles", D = 57.2958, CH = { L: [16, 19], R: [29, 32] };
const out = [];
for (const [id, t] of Object.entries(all)) {
  const ix = (p) => t.paths.indexOf(p) + 1; const P = (r, p) => { const v = r[ix(p)]; if (typeof v !== "string") return v; try { return JSON.parse(v); } catch { return v; } };
  const rows = t.rows.map((r) => ({ t: r[0], hip: P(r, V + ".segments.lowerTrunk.position"), L: P(r, V + ".segments.foot.left"), R: P(r, V + ".segments.foot.right"), r }))
    .filter((x) => x.hip && x.L?.position && x.R?.position);
  const floor = {}; for (const s of ["L", "R"]) { const ys = rows.map((r) => footLow(r[s])).sort((a, b) => a - b); floor[s] = ys[Math.floor(ys.length * 0.05)]; }
  const on = (r, s) => footLow(r[s]) < floor[s] + 0.02;
  for (const s of ["L", "R"]) { const side = s === "L" ? "left" : "right";
    for (let i = 1; i < rows.length; i++) {
      if (!(!on(rows[i], s) && on(rows[i - 1], s))) continue;
      let j = i; while (j + 1 < rows.length && !on(rows[j + 1], s)) j++;
      const sw = rows.slice(i, j + 1); const dur = sw.at(-1).t - sw[0].t; if (dur < 0.1 || dur > 0.8 || j + 1 >= rows.length) continue;
      const a = sw[0], b = sw.at(-1); const sp = Math.hypot(b.hip.x - a.hip.x, b.hip.z - a.hip.z) / dur; if (sp < 2 || sp > 3.5) continue;
      const hip = sw.map((r) => P(r.r, V + ".angles.hip." + side + " flexion") * D); const knee = sw.map((r) => P(r.r, V + ".angles.knee." + side + " flexion") * D);
      let rate = 0; for (let k = 1; k < sw.length; k++) rate = Math.max(rate, (hip[k] - hip[k - 1]) / (sw[k].t - sw[k - 1].t));
      let act = 0, pull = 0; for (const r of sw) { act += +P(r.r, M + ".activation." + CH[s][0]) / sw.length; pull = Math.max(pull, Math.abs(+P(r.r, M + ".pulled." + CH[s][0])) / (Math.abs(+P(r.r, M + ".ceiling." + CH[s][0])) || 1)); }
      const yMax = Math.max(...sw.map((r) => footLow(r[s]))) - floor[s]; out.push({ yMax, dur, sp, h0: hip[0], hMax: Math.max(...hip), hEnd: hip.at(-1), rate, kMax: Math.max(...knee), act, pull });
    } }
}
const m = (k) => (out.reduce((x, o) => x + o[k], 0) / out.length).toFixed(2);
console.log("swings", out.length, "| time s", m("dur"), "| speed", m("sp"), "| hip flexion at lift", m("h0"), "most", m("hMax"), "at landing", m("hEnd"),
  "| hip peak rate deg/s", m("rate"), "| knee most", m("kMax"), "| hip act mean", m("act"), "pull/ceiling peak", m("pull"), "| foot most high m", m("yMax"));
