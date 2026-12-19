// Each running stance from 1 s before the stop's order to the fall: the plan's highest vy in it (past its landing frame), the
// body's vy and height change at its end, its length; split by whether the trial went down within 1 s of the stance's end.
const B = "body.mind.layers.motor.balance."; const V = "body.mind.layers.view.";
const out = [];
for (const file of process.argv.slice(2)) { const all = require(require("path").resolve(file));
  for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const P = (r, q) => { const i = ix(q); if (!i) return null; let v = r[i]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) v = JSON.parse(v); return v; };
    const R = t.rows; let o = null, down = Infinity; for (let i = 1; i < R.length; i++) { if (o === null && P(R[i - 1], "script.orders.move") && !P(R[i], "script.orders.move") && R[i][0] > 3) o = R[i][0]; if (down === Infinity && P(R[i], V + "down")) down = R[i][0]; }
    if (o === null) continue;
    for (const sd of ["left", "right"]) { const l = (r) => (P(r, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
      for (let j = 1; j < R.length; j++) { if (R[j][0] < o - 1 || R[j][0] > down) continue; if (!(!l(R[j - 1]) && l(R[j]) && P(R[j], B + "step.running"))) continue;
        let e = j; while (e < R.length - 1 && l(R[e])) e++; if (e - j < 3) continue;
        let peak = -Infinity; for (let q = j + 2; q < e; q++) peak = Math.max(peak, P(R[q], B + "reading.planVelocity").y);
        const v2 = P(R[e], B + "reading.velocity"), c = P(R[j], B + "reading.centre"), c2 = P(R[e], B + "reading.centre");
        out.push({ stop: R[j][0] >= o, peak, vy: v2.y, dy: c2.y - c.y, s: R[e][0] - R[j][0], down: down - R[e][0] < 1 }); } } } }
const m = (a, k) => (a.reduce((x, r) => x + r[k], 0) / a.length).toFixed(3);
for (const stop of [false, true]) for (const d of [true, false]) { const a = out.filter((r) => r.stop === stop && r.down === d); if (!a.length) continue;
  console.log(`${stop ? "stop " : "run  "} ${d ? "down in 1 s" : "not       "} ${String(a.length).padStart(4)}: plan's peak vy ${m(a, "peak")} body's end vy ${m(a, "vy")} share ${(a.reduce((x, r) => x + r.vy, 0) / a.reduce((x, r) => x + r.peak, 0)).toFixed(2)} rise ${m(a, "dy")} length ${m(a, "s")}`); }
