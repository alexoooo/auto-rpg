// Two rows' five traced draws (r5-<name>-<k>.json), paired draw by draw: falls in the run (before 0.5 s past the order) and in
// the stop; running stances (6 s to the order, over 2.4 m/s) asking under 1,500 N up in their first 0.15 s, and landing under
// 0.16 m ahead of the centre; the stop's most speed lost in one single stance and its time under 0.15 m/s.
const path = require("path");
const B = "body.mind.layers.motor.balance.";
function draws(name) {
  const out = {};
  for (let k = 0; k < 5; k++) {
    const A = require(path.resolve(`.tmp/walk/r5-${name}-${k}.json`));
    for (const [id, t] of Object.entries(A)) {
      const ix = (q) => t.paths.indexOf(q) + 1;
      const R = t.rows;
      const d = R.findIndex((r) => String(r[ix("body.mind.layers.view.down")]) === "true");
      const askY = (j, s) => +((/"force":\{"x":[^,]*,"y":([-0-9.e]+)/.exec(R[j][ix(B + "reading.ends.foot." + s + ".asked")]) ?? [0, 0])[1]);
      const load = (j, s) => +(R[j][ix(B + "reading.ends.foot." + s + ".load")] ?? 0) > 0;
      const runEnd = Math.min(d >= 0 ? d : 1e9, 1800, R.length - 20);
      let weak = 0, under = 0, lost = 0, slow = null, at = -1, from = 0;
      for (let j = 721; j < runEnd; j++) for (const s of ["left", "right"]) {
        const o = s === "left" ? "right" : "left";
        if (!load(j, s) || load(j - 1, s) || load(j - 1, o)) continue;
        const v = JSON.parse(R[j][ix(B + "reading.velocity")]);
        const sp = Math.hypot(v.x, v.z);
        if (sp < 2.4) continue;
        let peak = 0;
        for (let q = j; q < j + 18; q++) peak = Math.max(peak, askY(q, s));
        if (peak < 1500) weak++;
        const c = JSON.parse(R[j][ix(B + "reading.centre")]);
        const m = JSON.parse(R[j][ix(B + "reading.ends.foot." + s + ".middle")]);
        if (((m.x - c.x) * v.x + (m.z - c.z) * v.z) / sp < 0.16) under++;
      }
      const end = Math.min(d >= 0 ? d : 1e9, R.length);
      for (let j = 1800; j < end; j++) {
        const v = JSON.parse(R[j][ix(B + "reading.velocity")]);
        const sp = Math.hypot(v.x, v.z);
        if (slow === null && sp < 0.15) slow = (j - 1800) / 120;
        const l = load(j, "left");
        const r = load(j, "right");
        if (l !== r) { if (at < 0) { at = j; from = sp; } } else if (at >= 0) { lost = Math.max(lost, from - sp); at = -1; }
      }
      out[`${k}:${id}`] = { run: d >= 0 && d < 1860 ? 1 : 0, stop: d >= 1860 ? 1 : 0, weak, under, lost: d >= 0 ? null : lost, slow: d >= 0 ? null : slow };
    }
  }
  return out;
}
const [an, bn] = process.argv.slice(2);
const a = draws(an);
const b = draws(bn);
const ids = Object.keys(a).filter((k) => k in b);
for (const k of ["run", "stop", "weak", "under", "lost", "slow"]) {
  const both = ids.filter((i) => a[i][k] !== null && b[i][k] !== null);
  const d = both.map((i) => b[i][k] - a[i][k]);
  const m = d.reduce((s, x) => s + x, 0) / d.length;
  const se = Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / (d.length - 1) / d.length);
  const sum = (o) => both.reduce((s, i) => s + o[i][k], 0);
  console.log(k.padEnd(5), "n", both.length, an, (sum(a) / (k === "lost" || k === "slow" ? both.length : 1)).toFixed(3), bn, (sum(b) / (k === "lost" || k === "slow" ? both.length : 1)).toFixed(3),
    "paired", m.toFixed(4), "+-", se.toFixed(4), `(${(Math.abs(m) / (se || 1)).toFixed(1)}x)`);
}
