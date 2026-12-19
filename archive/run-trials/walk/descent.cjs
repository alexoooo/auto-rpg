// At each fresh running touchdown: the foot's speed down and forward relative to the centre, over the 2 frames before; bounced or held.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance."; const V = "body.mind.layers.view.segments.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && v[0] === "{") { try { v = JSON.parse(v); } catch { const m = v.match(/"position":(\{[^}]*\})/); v = m ? { position: JSON.parse(m[1]) } : null; } } return v; };
const out = { held: [], bounced: [] };
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  for (const side of ["left", "right"]) { const key = B + "reading.ends.foot." + side + ".touching";
    for (let i = 3; i < rows.length; i++) { if (!P(rows[i], ix, key) || P(rows[i - 1], ix, key) || P(rows[i], ix, B + "step.running") === false) continue;
      let k = i - 1, off = 0; while (k > 0 && !P(rows[k], ix, key)) { off = rows[i][0] - rows[k][0]; k--; } if (off < 0.05) continue;
      let j = i; while (j + 1 < rows.length && P(rows[j + 1], ix, key)) j++; const held = rows[j][0] - rows[i][0] + (rows[1][0] - rows[0][0]);
      const a = P(rows[i - 2], ix, V + "foot." + side), b = P(rows[i], ix, V + "foot." + side); if (!a || !b) continue; const dt = rows[i][0] - rows[i - 2][0];
      const v = P(rows[i], ix, B + "reading.velocity"), sp = Math.hypot(v.x, v.z);
      const fy = (b.position.y - a.position.y) / dt; const fh = ((b.position.x - a.position.x) * v.x + (b.position.z - a.position.z) * v.z) / sp / dt;
      (held < 0.03 ? out.bounced : out.held).push({ fy, slip: fh - sp, vy: v.y }); } } }
const med = (xs) => { const s = [...xs].sort((p, q) => p - q); return s.length ? s[s.length >> 1].toFixed(2) : "-"; };
for (const [k, xs] of Object.entries(out)) console.log(`${k} ${xs.length}: foot down ${med(xs.map(x => x.fy))} m/s, foot along less the body's ${med(xs.map(x => x.slip))} m/s, body vy ${med(xs.map(x => x.vy))}`);
