const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance."; const V = "body.mind.layers.view.segments.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { const m = v.match(/"position":(\{[^}]*\})/); v = { position: JSON.parse(m[1]) }; } } return v; };
const L = [];
for (const [id, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  for (const side of ["left", "right"]) { const key = B + "reading.ends.foot." + side + ".touching";
    for (let i = 1; i < rows.length; i++) { const r = rows[i]; if (!P(r, ix, key) || P(rows[i - 1], ix, key) || !P(r, ix, B + "step.running")) continue;
      let j = i; while (j + 1 < rows.length && P(rows[j + 1], ix, key)) j++;
      const c = P(r, ix, B + "reading.centre"), v = P(r, ix, B + "reading.velocity"), sp = Math.hypot(v.x, v.z); const f = P(r, ix, B + "reading.ends.foot." + side + ".middle");
      const to = P(rows[i - 2], ix, B + "step.underway.swing.to"); const v1 = P(rows[j], ix, B + "reading.velocity");
      const along = ((f.x - c.x) * v.x + (f.z - c.z) * v.z) / sp; const aimed = Array.isArray(to) ? ((to[0] - c.x) * v.x + (to[1] - c.z) * v.z) / sp : NaN;
      L.push({ id: id.slice(0, 4), t: r[0], along, aimed, vy: v.y, sp, sp1: Math.hypot(v1.x, v1.z), T: rows[j][0] - r[0], cy: c.y }); } } }
L.sort((a, b) => a.id.localeCompare(b.id) || a.t - b.t);
for (const l of L) console.log(`${l.id} ${l.t.toFixed(2)} foot ${l.along.toFixed(2)} aimed ${l.aimed.toFixed(2)} | y ${l.cy.toFixed(2)} vy ${l.vy.toFixed(2)} | speed ${l.sp.toFixed(2)} -> ${l.sp1.toFixed(2)} over ${l.T.toFixed(2)} s`);
