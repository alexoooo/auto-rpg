// Per traced trial: the stop's and run's peak sideways speed, the stop's lowest centre and its largest speed lost in one
// single stance; paired between two traces (node margin.cjs <a.json> <b.json>): b - a, mean +- standard error.
const path = require("path");
const B = "body.mind.layers.motor.balance.";
function read(file) {
  const A = require(path.resolve(file));
  const out = {};
  for (const [id, t] of Object.entries(A)) {
    const ix = (q) => t.paths.indexOf(q) + 1;
    const R = t.rows;
    const d = R.findIndex((r) => String(r[ix("body.mind.layers.view.down")]) === "true");
    const end = Math.min(R.length, d >= 0 ? d : 1e9, 2040);
    const h = JSON.parse(R[1790][ix(B + "reading.velocity")]);
    const hs = Math.hypot(h.x, h.z);
    const hx = h.x / hs;
    const hz = h.z / hs;
    let run = 0, stop = 0, low = 9, lost = 0, at = -1, from = 0, land = 9, pl = true, pr = true;
    for (let j = 1200; j < end; j++) {
      const v = JSON.parse(R[j][ix(B + "reading.velocity")]);
      const a = Math.abs(v.x * hz - v.z * hx);
      if (j < 1800) run = Math.max(run, a); else stop = Math.max(stop, a);
      if (j >= 1800) low = Math.min(low, JSON.parse(R[j][ix(B + "reading.centre")]).y);
      const l = +(R[j][ix(B + "reading.ends.foot.left.load")] ?? 0) > 0;
      const r = +(R[j][ix(B + "reading.ends.foot.right.load")] ?? 0) > 0;
      const along = v.x * hx + v.z * hz;
      if (j >= 720 && j < 1800 && ((l && !pl) || (r && !pr))) land = Math.min(land, JSON.parse(R[j][ix(B + "reading.centre")]).y);
      pl = l;
      pr = r;
      if (l !== r) { if (at < 0) { at = j; from = along; } } else if (at >= 0) { if (at >= 1800) lost = Math.max(lost, from - along); at = -1; }
    }
    out[id] = { run, stop, low, lost, land, down: d >= 0 ? 1 : 0 };
  }
  return out;
}
const a = read(process.argv[2]);
const b = read(process.argv[3]);
const ids = Object.keys(a).filter((k) => k in b);
for (const k of ["down", "land", "lost"]) {
  const d = ids.map((i) => b[i][k] - a[i][k]);
  const m = d.reduce((s, x) => s + x, 0) / d.length;
  const se = Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / (d.length - 1) / d.length);
  const ma = ids.reduce((s, i) => s + a[i][k], 0) / ids.length;
  const top = (o) => ids.map((i) => o[i][k]).sort((x, y) => k === "land" ? x - y : y - x).slice(0, 4).map((x) => x.toFixed(2)).join(" ");
  console.log(k.padEnd(5), "a", ma.toFixed(3), "b-a", m.toFixed(3), "+-", se.toFixed(3), `(${(Math.abs(m) / (se || 1)).toFixed(1)}x)`, "tails a", top(a), "b", top(b));
}
