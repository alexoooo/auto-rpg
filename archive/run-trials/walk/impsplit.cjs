// While running at 1.4+ m/s: the impulse along the run (79 kg x the centre's change of speed along its way), N s per second run,
// split by what bears: one foot, both, or none (flight); and the share of time in each.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const S = { one: [0, 0], both: [0, 0], none: [0, 0] };
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  for (let k = 0; k < rows.length - 1; k++) { const r = rows[k]; if (!P(r, ix, B + "step.running")) continue; const w = P(r, ix, B + "reading.velocity"), v = P(rows[k + 1], ix, B + "reading.velocity");
    const sp = Math.hypot(w.x, w.z); if (sp < 1.4 || P(r, ix, B + "reading.centre").y < 0.75) continue; const n = ["left", "right"].filter((sd) => (P(rows[k + 1], ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33).length;
    const s = n === 0 ? S.none : n === 1 ? S.one : S.both; s[0] += 79 * ((v.x - w.x) * w.x + (v.z - w.z) * w.z) / sp; s[1] += rows[k + 1][0] - r[0]; } }
const T = S.one[1] + S.both[1] + S.none[1];
for (const [k, [imp, time]] of Object.entries(S)) console.log(k.padEnd(5), "impulse N s per s run", (imp / T).toFixed(1).padStart(7), " time share", (100 * time / T).toFixed(0) + "%");
