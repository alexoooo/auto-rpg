// Running stances on the load reading at 1.4+ m/s, by tenths: the plan's vertical ask (79 x plan.dbg[3]), the force up the
// solve chose for the bearing sole (reading.shortfall.cop's third field, the last step's), and what the ground gave, N.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const T = Array.from({ length: 10 }, () => ({ ask: [], chose: [], got: [], cop: [], load: [], knee: [], kang: [] }));
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 1; i < rows.length - 1; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
    let j = i; while (j + 1 < rows.length - 1 && on(rows[j + 1], sd)) j++; if (rows[j][0] - rows[i][0] < 0.08 || !P(rows[i], ix, B + "step.running") || P(rows[i], ix, B + "reading.centre").y < 0.75) { i = j; continue; }
    const v0 = P(rows[i], ix, B + "reading.velocity"), sp = Math.hypot(v0.x, v0.z); if (sp < 1.4) { i = j; continue; } const ux = v0.x / sp, uz = v0.z / sp;
    for (let k = i; k <= j; k++) { if (on(rows[k], ot)) continue; const x = T[Math.min(9, Math.floor(10 * (k - i) / (j - i + 1)))];
      const d = P(rows[k], ix, B + "plan.dbg"), c = String(P(rows[k + 1], ix, B + "reading.shortfall.cop") ?? ""), m = P(rows[k], ix, B + "reading.ends.foot." + sd + ".middle");
      const v = P(rows[k + 1], ix, B + "reading.velocity"), w = P(rows[k], ix, B + "reading.velocity"), dt = rows[k + 1][0] - rows[k][0];
      if (d && d.length) x.ask.push(79 * d[3]); const f = c.split(";")[0].split("|"); if (f.length === 3) { x.chose.push(+f[2]); if (m) x.cop.push((+f[0] - m.x) * ux + (+f[1] - m.z) * uz); }
      x.got.push(79 * ((v.y - w.y) / dt + 9.81)); { const kn = String(P(rows[k], ix, B + "plan.knee") ?? ""); if (kn.includes("|")) { const [c, st] = kn.split(";")[0].split("|").map(Number); x.knee.push(Math.abs(c) / st); x.kang.push(+kn.split(";")[0].split("|")[2]); } } x.load.push(120 * (P(rows[k + 1], ix, B + "reading.ends.foot." + sd + ".load") ?? 0)); } i = j; } }
const med = (xs, p = 0) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(p) : "-"; };
console.log("asked up   " + T.map((x) => med(x.ask).padStart(6)).join("")); console.log("chosen up  " + T.map((x) => med(x.chose).padStart(6)).join(""));
console.log("given up   " + T.map((x) => med(x.got).padStart(6)).join("")); console.log("knee/str % " + T.map((x) => String(Math.round(100 * ([...x.knee].sort((a, b) => a - b)[x.knee.length >> 1] ?? 0))).padStart(6)).join("")); console.log("knee deg s " + T.map((x) => String([...x.kang].sort((a, b) => a - b)[x.kang.length >> 1] ?? 0).padStart(6)).join("")); console.log("sole load  " + T.map((x) => med(x.load).padStart(6)).join("")); console.log("cop, m     " + T.map((x) => med(x.cop, 3).padStart(7)).join(""));
