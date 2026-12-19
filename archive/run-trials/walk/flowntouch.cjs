// Frames where a flown step's swinging foot touches the ground (its step not yet ended), at speed, and how long each lasts.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
let frames = 0, spells = 0, run = 0, total = 0;
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; let on = false;
  for (const r of t.rows) { if (P(r, ix, B + "reading.centre").y < 0.75) break; if (!P(r, ix, B + "step.running")) { on = false; continue; } total++;
    const foot = P(r, ix, B + "step.underway.swing.foot"); const hit = foot && P(r, ix, B + "step.underway.flown") && P(r, ix, B + "reading.ends." + foot + ".touching");
    if (hit) { frames++; if (!on) spells++; } on = !!hit; } }
console.log(`running frames ${total}; a flown step's swinging foot down while it flies: ${frames} frames (${(frames / 120).toFixed(2)} s) in ${spells} spells`);
