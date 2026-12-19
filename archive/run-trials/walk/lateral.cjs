// Each running stance sideways: its sole's offset from the centre outward (+ = to the sole's own side) at touchdown, the centre's sideways speed toward the sole's side at touchdown and at take-off, and the capture point's sideways place against the sole at take-off (+ = still inside, toward the next foot's side).
const all = require(require("path").resolve(process.argv[2])); const lo = +process.argv[3], hi = +process.argv[4]; const B = "body.mind.layers.motor.balance."; const V = "body.mind.layers.view.segments.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { const m = v.match(/"position":(\{[^}]*\})/); v = { position: JSON.parse(m[1]) }; } } return v; };
const S = [];
for (const [id, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  for (const side of ["left", "right"]) { const key = B + "reading.ends.foot." + side + ".touching", sgn = side === "right" ? 1 : -1;
    for (let i = 1; i < rows.length; i++) { if (!P(rows[i], ix, key) || P(rows[i - 1], ix, key) || P(rows[i], ix, B + "step.running") === false) continue;
      let j = i; while (j + 1 < rows.length && P(rows[j + 1], ix, key)) j++; const T = rows[j][0] - rows[i][0]; if (T < 0.08 || T > 0.5) continue;
      const v0 = P(rows[i], ix, B + "reading.velocity"), sp = Math.hypot(v0.x, v0.z); if (sp < lo || sp > hi) continue;
      const ux = v0.x / sp, uz = v0.z / sp, rx = uz, rz = -ux; // the run's right
      const side_ = (p, c) => ((p.x - c.x) * rx + (p.z - c.z) * rz) * sgn;
      const c0 = P(rows[i], ix, B + "reading.centre"), f0 = P(rows[i], ix, V + "foot." + side).position, c1 = P(rows[j], ix, B + "reading.centre"), v1 = P(rows[j], ix, B + "reading.velocity"), f1 = P(rows[j], ix, V + "foot." + side).position;
      const w = Math.sqrt(9.81 / c1.y); const cap = { x: c1.x + v1.x / w, z: c1.z + v1.z / w };
      S.push({ out: side_(f0, c0), vin: (v0.x * rx + v0.z * rz) * sgn, vout: (v1.x * rx + v1.z * rz) * sgn, cap: -side_(f1, cap) }); } } }
const q = (a, p) => { a = a.slice().sort((x, y) => x - y); return a[Math.floor(p * (a.length - 1))]; };
console.log(`${S.length} stances at ${lo}-${hi} m/s (median, 10%-90%):`);
for (const k of ["out", "vin", "vout", "cap"]) { const a = S.map((s) => s[k]); console.log(`  ${k.padEnd(5)} ${q(a, 0.5).toFixed(3)}  (${q(a, 0.1).toFixed(3)} to ${q(a, 0.9).toFixed(3)})`); }
console.log(`  capture point outside its own sole at take-off (cap < 0): ${(100 * S.filter((s) => s.cap < 0).length / S.length).toFixed(0)}%`);
