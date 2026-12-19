// Running stances (the step's other foot bearing, not flown): the rest, the leg's length at landing, least and at take-off, and by tenths
// the acceleration along the leg the plan asked (its velocity's change) against the one the centre got, m/s^2, with gravity's part.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const tenths = Array.from({ length: 10 }, () => ({ asked: [], given: [] })); const runs = {};
for (const [id, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const fell = rows.findIndex((r) => P(r, ix, B + "reading.centre").y < 0.6);
  for (let i = 1; i < (fell < 0 ? rows.length : fell); i++) { const r = rows[i], q = rows[i - 1];
    const foot = P(r, ix, B + "step.underway.swing.foot"); if (!foot || !P(r, ix, B + "step.running") || P(r, ix, B + "step.underway.flown")) continue;
    if (P(q, ix, B + "step.underway.swing.foot") === foot && !P(q, ix, B + "step.underway.flown")) continue; // the stance's first frame
    const side = foot === "foot.left" ? "right" : "left"; if (!P(r, ix, B + "reading.ends.foot." + side + ".touching")) continue;
    let j = i; while (j + 1 < rows.length && P(rows[j + 1], ix, B + "step.underway.swing.foot") === foot && !P(rows[j + 1], ix, B + "step.underway.flown")) j++;
    if (j - i < 8) { i = j; continue; }
    const leg = (k) => { const c = P(rows[k], ix, B + "reading.centre"), s = P(rows[k], ix, B + "reading.ends.foot." + side + ".middle"); const d = [c.x - s.x, c.y - s.y, c.z - s.z]; const l = Math.hypot(...d); return [l, d.map((x) => x / l)]; };
    let least = 9; for (let k = i; k <= j; k++) least = Math.min(least, leg(k)[0]);
    (runs[id.slice(0, 4)] ??= []).push(`${r[0].toFixed(2)} rest ${(+P(rows[i + 2], ix, B + "plan.rest")).toFixed(3)} leg ${leg(i)[0].toFixed(3)} > ${least.toFixed(3)} > ${leg(j)[0].toFixed(3)} ${P(rows[j + 1], ix, B + "step.underway.flown") ? "flew" : "no flight"}`);
    for (let k = i + 1; k <= j; k++) { const dt = rows[k][0] - rows[k - 1][0]; const [, u] = leg(k); const pv = P(rows[k], ix, B + "plan.velocity"), pv0 = P(rows[k - 1], ix, B + "plan.velocity"), v = P(rows[k], ix, B + "reading.velocity"), v0 = P(rows[k - 1], ix, B + "reading.velocity");
      if (!pv || !pv0) continue; const ask = ((pv.x - pv0.x) * u[0] + (pv.y - pv0.y + 9.81 * dt) * u[1] + (pv.z - pv0.z) * u[2]) / dt, got = ((v.x - v0.x) * u[0] + (v.y - v0.y + 9.81 * dt) * u[1] + (v.z - v0.z) * u[2]) / dt;
      const tth = Math.min(9, Math.floor(10 * (k - i) / (j - i + 1))); if (Math.abs(ask) < 200) { tenths[tth].asked.push(ask); tenths[tth].given.push(got); } }
    i = j; } }
const mean = (xs) => (xs.reduce((a, b) => a + b, 0) / Math.max(xs.length, 1)).toFixed(1);
console.log("along the leg, m/s^2 with gravity's part (g = 9.81): tenth asked given"); tenths.forEach((x, k) => console.log(`  ${k}  ${mean(x.asked)}  ${mean(x.given)}`));
for (const id of ["0c4e", "3a2c"]) { console.log("==", id); for (const l of (runs[id] ?? []).slice(-12)) console.log("  " + l); }
