// Running single stance, each half: the stance limb's power in (delivered torque x joint speed, hip, knee and ankle), against the
// rate of the body's energy: the centre's (kinetic and potential), each leg's and the rest's about the centre; and where the ground
// pushed the sole against the solve's patch, along the travel and up.
const B = "body.mind.layers.motor.balance.";
const at = (s) => { const m = typeof s === "string" && s.match(/"at":\{"x":([-\d.e]+),"y":([-\d.e]+),"z":([-\d.e]+)\}/); return m ? [+m[1], +m[2], +m[3]] : null; };
const g = {};
for (const file of process.argv.slice(2)) { const all = require(require("path").resolve(file));
  for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const P = (r, q) => { let v = r[ix(q)]; if (typeof v === "string" && v[0] === "{") try { v = JSON.parse(v); } catch {} return v; }; const R = t.rows;
    for (const sd of ["left", "right"]) { const o = sd === "left" ? "right" : "left"; const l = (r, s) => (P(r, B + "reading.ends.foot." + s + ".load") ?? 0) > 0.33;
      for (let j = 1; j < R.length; j++) { if (!(!l(R[j - 1], sd) && l(R[j], sd) && P(R[j], B + "step.running") && P(R[j], "script.orders.move"))) continue;
        let e = j; while (e < R.length - 1 && l(R[e], sd)) e++; if (e - j < 6) continue;
        for (let q = j + 2; q < e - 1; q++) { if (l(R[q], o) || l(R[q + 1], o)) continue; const tq = P(R[q + 1], B + "plan.torques"); const e0 = P(R[q], B + "reading.energy"), e1 = P(R[q + 1], B + "reading.energy"); if (!tq || !e0 || !e1) continue;
          const dt = R[q + 1][0] - R[q][0]; const E0 = e0.split(",").map(Number), E1 = e1.split(",").map(Number);
          let pin = 0; for (const part of tq.split("|")) { const f = part.split(":"); if (!f[0].includes("." + sd + " ")) continue; pin += +f[4] * +f[3]; }
          const stanceI = sd === "left" ? 1 : 2, swingI = sd === "left" ? 2 : 1;
          const h = g[q - j > (e - j) / 2 ? "second" : "first"] ??= { n: 0, pin: 0, dE: 0, centre: 0, stance: 0, swing: 0, rest: 0, ahead: 0, up: 0, m: 0 };
          h.n++; h.pin += pin; h.all = (h.all ?? 0) + (P(R[q + 1], B + "plan.work") ?? 0); const d = (i) => (E1[i] - E0[i]) / dt;
          h.centre += d(0) + d(4); h.stance += d(stanceI); h.swing += d(swingI); h.rest += d(3); h.dE += d(0) + d(1) + d(2) + d(3) + d(4);
          const pa = P(R[q + 1], B + "reading.ends.foot." + sd + ".pushedAt"), as = at(P(R[q], B + "reading.ends.foot." + sd + ".asked"));
          if (pa && as) { const [x, y, z] = pa.split(",").map(Number); const v = P(R[q], B + "reading.velocity"), sp = Math.hypot(v.x, v.z) || 1; h.ahead += ((x - as[0]) * v.x + (z - as[2]) * v.z) / sp; h.up += y - as[1]; h.m++; } } } } } }
for (const [k, h] of Object.entries(g)) { const f = (x) => (x / h.n).toFixed(0).padStart(5);
  console.log(`${k} half, ${h.n} frames: every joint's power in ${f(h.all)} W, the stance limb's ${f(h.pin)} W; body's energy rate ${f(h.dE)} W: centre ${f(h.centre)}, stance leg ${f(h.stance)}, swing leg ${f(h.swing)}, the rest ${f(h.rest)}`);
  console.log(`   the ground pushed ${(100 * h.ahead / h.m).toFixed(1)} cm ahead of the solve's patch along the travel, ${(100 * h.up / h.m).toFixed(1)} cm above it`); }
