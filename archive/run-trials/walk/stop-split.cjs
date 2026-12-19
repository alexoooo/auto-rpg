// Each trial: when running began, when the stop was asked (the walk asked falls to nothing after running), when it fell.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
let before = 0, after = 0, stood = 0; const runFor = [], fallAfterStop = [], stopSpeed = [];
for (const [id, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; let ran = null, stop = null, fell = null, sp = 0;
  for (const r of t.rows) { const c = P(r, ix, B + "reading.centre"), v = P(r, ix, B + "reading.velocity");
    if (ran === null && P(r, ix, B + "step.running")) ran = r[0];
    const w = P(r, ix, B + "step.striding");
    if (ran !== null && stop === null && (w === null || Math.hypot(w[0], w[1]) < 0.1) && !P(r, ix, B + "step.running")) { stop = r[0]; sp = Math.hypot(v.x, v.z); }
    if (fell === null && c.y < 0.6) fell = r[0]; }
  if (fell === null) stood++; else if (stop === null || fell < stop) { before++; runFor.push(fell - ran); } else { after++; fallAfterStop.push(fell - stop); stopSpeed.push(sp); }
  if (process.env.V) console.log(id.slice(0, 4), "ran", ran?.toFixed(2), "stop", stop?.toFixed(2), "fell", fell?.toFixed(2), "at", sp.toFixed(2)); }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(2) : "-"; };
console.log(`fell running ${before} (median ${med(runFor)} s after running began), fell in the stop ${after} (median ${med(fallAfterStop)} s after it, from ${med(stopSpeed)} m/s), stood ${stood}`);
