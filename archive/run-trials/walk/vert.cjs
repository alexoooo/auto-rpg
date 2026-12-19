// A running stance (one sole down alone) by tenths of its time: the centre's rise, the hip over the sole, the knee's bend, and the stance knee's and ankle's activations.
const all = require(require("path").resolve(process.argv[2])); const lo = +process.argv[3], hi = +process.argv[4];
const B = "body.mind.layers.motor.balance."; const V = "body.mind.layers.view.segments.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { const m = v.match(/"position":(\{[^}]*\})/); v = { position: JSON.parse(m[1]) }; } } return v; };
const bins = Array.from({ length: 11 }, () => ({ n: 0, vy: 0, hip: 0, knee: 0, ka: 0, aa: 0 })); let stances = 0; const offs = [];
const ang = (a, b, c) => { const u = [b.x - a.x, b.y - a.y, b.z - a.z], w = [c.x - b.x, c.y - b.y, c.z - b.z]; const d = u[0] * w[0] + u[1] * w[1] + u[2] * w[2]; return Math.acos(Math.min(1, d / Math.hypot(...u) / Math.hypot(...w))) * 180 / Math.PI; };
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  for (const side of ["left", "right"]) { const key = B + "reading.ends.foot." + side + ".touching", other = B + "reading.ends.foot." + (side === "left" ? "right" : "left") + ".touching";
    const kc = side === "left" ? 19 : 32, ac = side === "left" ? 20 : 33;
    for (let i = 1; i < rows.length; i++) { if (!P(rows[i], ix, key) || P(rows[i - 1], ix, key) || P(rows[i], ix, B + "step.running") === false) continue;
      let j = i; while (j + 1 < rows.length && P(rows[j + 1], ix, key)) j++; const T = rows[j][0] - rows[i][0]; if (T < 0.08 || T > 0.5) continue;
      const v = P(rows[i], ix, B + "reading.velocity"), sp = Math.hypot(v.x, v.z); if (sp < lo || sp > hi) continue;
      if (rows.slice(i, j + 1).some((r) => P(r, ix, other))) continue; stances++;
      for (let k = i; k <= j + 1 && k < rows.length; k++) { const r = rows[k]; const b = bins[Math.min(10, Math.round(10 * (r[0] - rows[i][0]) / T))];
        const th = P(r, ix, V + "thigh." + side).position, sh = P(r, ix, V + "shank." + side).position, ft = P(r, ix, V + "foot." + side).position;
        b.n++; b.vy += P(r, ix, B + "reading.velocity").y; b.hip += P(r, ix, V + "lowerTrunk").position.y - ft.y; b.knee += ang(th, sh, ft); b.ka += +P(r, ix, "body.muscles.activation." + kc); b.aa += +P(r, ix, "body.muscles.activation." + ac); }
      offs.push(P(rows[Math.min(j + 1, rows.length - 1)], ix, B + "reading.velocity").y); } } }
offs.sort((a, b) => a - b);
console.log(`${stances} stances at ${lo}-${hi} m/s; rise as the sole leaves, median ${offs[offs.length >> 1].toFixed(2)} m/s`);
console.log("tenth  rise m/s  hip over ankle m  knee bend deg  knee act  ankle act");
bins.forEach((b, k) => console.log(`${String(k).padStart(4)}  ${(b.vy / b.n).toFixed(2).padStart(7)}  ${(b.hip / b.n).toFixed(3).padStart(10)}  ${(b.knee / b.n).toFixed(0).padStart(10)}  ${(b.ka / b.n).toFixed(2).padStart(8)}  ${(b.aa / b.n).toFixed(2).padStart(8)}`));
