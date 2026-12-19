// Touches by the foot the step swings that end with it still swinging: where from the hip, when in the swing, and the L at the next landing.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance."; const V = "body.mind.layers.view.segments.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && v[0] === "{") v = JSON.parse(v); return v; };
let scuffs = [], swings = 0, fallsAfter = 0, falls = 0;
for (const [id, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  let swingStart = -1, last = "";
  for (let i = 1; i < rows.length; i++) { const r = rows[i], p = rows[i - 1]; const sf = String(P(r, ix, B + "step.underway.swing.foot")); if (sf !== last) { if (P(r, ix, B + "step.running")) swings++; swingStart = i; last = sf; }
    if (!P(r, ix, B + "step.running")) continue;
    for (const side of ["left", "right"]) { const key = B + "reading.ends.foot." + side + ".touching"; if (!P(r, ix, key) || P(p, ix, key) || !sf.includes(side)) continue;
      let j = i; while (j + 1 < rows.length && P(rows[j + 1], ix, key)) j++; if (!String(P(rows[j], ix, B + "step.underway.swing.foot")).includes(side)) continue;
      const v = P(r, ix, B + "reading.velocity"), sp = Math.hypot(v.x, v.z), hip = P(r, ix, V + "lowerTrunk").position, ft = P(r, ix, V + "foot." + side).position;
      scuffs.push({ id, t: i / 60, sp, along: ((ft.x - hip.x) * v.x + (ft.z - hip.z) * v.z) / sp, into: (i - swingStart) / 60, T: (j - i + 1) / 60 }); } } }
const s = scuffs.filter((q) => q.sp > 1); const med = (a) => { a = a.slice().sort((x, y) => x - y); return a[a.length >> 1]; };
console.log(`running swings ${swings}; scuffs over 1 m/s ${s.length}: from the hip median ${med(s.map((q) => q.along)).toFixed(2)} m, into the swing median ${med(s.map((q) => q.into)).toFixed(3)} s, touch median ${med(s.map((q) => q.T)).toFixed(3)} s`);
const hist = {}; for (const q of s) { const k = (Math.floor(q.into / 0.05) * 0.05).toFixed(2); hist[k] = (hist[k] || 0) + 1; } console.log("into the swing (s):", JSON.stringify(hist));
