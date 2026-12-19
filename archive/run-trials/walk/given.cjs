// Running single-stance frames past the landing's first two: the ground's vertical force given (load x 120) over what the solve's
// torques count on at the sole, split by whether the bearing ankle (either freedom) and the knee are past their strength.
const B = "body.mind.layers.motor.balance.";
const force = (s) => { if (typeof s !== "string") return s?.force ?? null; const m = s.match(/"force":\{"x":([-\d.e]+),"y":([-\d.e]+),"z":([-\d.e]+)\}/); return m ? { x: +m[1], y: +m[2], z: +m[3] } : null; };
const g = {};
for (const file of process.argv.slice(2)) { const all = require(require("path").resolve(file));
  for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const P = (r, q) => { let v = r[ix(q)]; if (typeof v === "string" && v[0] === "{") try { v = JSON.parse(v); } catch {} return v; }; const R = t.rows;
    for (const sd of ["left", "right"]) { const o = sd === "left" ? "right" : "left"; const l = (r, s) => (P(r, B + "reading.ends.foot." + s + ".load") ?? 0) > 0.33;
      for (let j = 1; j < R.length; j++) { if (!(!l(R[j - 1], sd) && l(R[j], sd) && P(R[j], B + "step.running") && P(R[j], "script.orders.move"))) continue;
        let e = j; while (e < R.length - 1 && l(R[e], sd)) e++; if (e - j < 4) continue;
        for (let q = j + 2; q < e; q++) { if (l(R[q], o)) continue; const as = force(P(R[q], B + "reading.ends.foot." + sd + ".asked")); const tq = P(R[q + 1], B + "plan.torques"); if (!as || !tq) continue;
          const parts = Object.fromEntries(tq.split("|").map((p) => p.split(":")).filter((f) => f[0].includes("." + sd + " ")).map((f) => [f[0].replace("." + sd, ""), Math.abs(+f[1])]));
          const ankle = (parts["ankle dorsiflexion"] ?? 0) > 1 || (parts["ankle inversion"] ?? 0) > 1, knee = (parts["knee flexion"] ?? 0) > 1;
          const key = `${q - j > (e - j) / 2 ? "second" : "first "} half, ankle ${ankle ? "past" : "within"}, knee ${knee ? "past  " : "within"}`;
          const a = g[key] ??= { n: 0, as: 0, gv: 0 }; a.n++; a.as += as.y; a.gv += P(R[q + 1], B + "reading.ends.foot." + sd + ".load") * 120; } } } } }
for (const [k, a] of Object.entries(g).sort()) console.log(`${k}: ${String(a.n).padStart(6)} frames, counted on ${(a.as / a.n).toFixed(0).padStart(5)} N, given ${(a.gv / a.n).toFixed(0).padStart(5)} N, ${(a.gv / a.as).toFixed(2)}`);
