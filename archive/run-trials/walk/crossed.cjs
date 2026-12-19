// At each step's start (the swing's foot changes, running): the capture point across from the other (bearing) foot, away from the swinging one, m, the heading the centre's travel over the second about it. Then: which precede a fall within 1.5 s.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance."; const V = "body.mind.layers.view.segments.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { const m = v.match(/"position":(\{[^}]*\})/); v = { position: JSON.parse(m[1]) }; } } return v; };
const out = []; let falls = 0;
for (const [id, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  const fallRow = rows.findIndex((r) => P(r, ix, B + "reading.centre").y < 0.6); const fallT = fallRow < 0 ? Infinity : rows[fallRow][0]; if (fallRow >= 0) falls++;
  let last = null;
  for (let i = 1; i < (fallRow < 0 ? rows.length : fallRow); i++) { const r = rows[i]; const f = P(r, ix, B + "step.underway.swing.foot"); if (f === last) continue; last = f; if (!f || !P(r, ix, B + "step.running")) continue;
    const a = rows[Math.max(0, i - 60)], b = rows[Math.min(rows.length - 1, i + 60)]; const ca = P(a, ix, B + "reading.centre"), cb = P(b, ix, B + "reading.centre");
    let hx = cb.x - ca.x, hz = cb.z - ca.z; const hn = Math.hypot(hx, hz); hx /= hn; hz /= hn; const rx = hz, rz = -hx;
    const swinging = f.includes("left") ? "left" : "right", other = swinging === "left" ? "right" : "left"; const away = swinging === "left" ? 1 : -1; // away from the swinging foot: right if it is the left
    const c = P(r, ix, B + "reading.centre"), v = P(r, ix, B + "reading.velocity"), w = Math.sqrt(9.81 / c.y); const cap = { x: c.x + v.x / w, z: c.z + v.z / w };
    const sole = P(r, ix, V + "foot." + other).position; const across = ((cap.x - sole.x) * rx + (cap.z - sole.z) * rz) * away;
    out.push({ id, t: r[0], across, fall: fallT - r[0] < 1.5 && fallT > r[0] }); } }
const crossed = out.filter((s) => s.across > 0.1), near = out.filter((s) => s.across > 0.03 && s.across <= 0.1), inside = out.filter((s) => s.across <= 0.03);
const rate = (a) => `${a.length} (${(a.length / Object.keys(all).length).toFixed(2)} a trial), ${a.filter((s) => s.fall).length} followed by a fall within 1.5 s`;
console.log(`${out.length} running step starts, ${falls} falls; capture point past the bearing foot, away from the swinging one:`); console.log("  over 0.1 m: " + rate(crossed)); console.log("  0.03-0.1 m: " + rate(near)); console.log("  within: " + rate(inside));
