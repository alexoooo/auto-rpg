// Each running stance from 1 s before the stop's order to the fall, its second half: each bearing hip, knee and ankle freedom's
// torque over its strength (mean, and the share of frames at it), and the solve's vertical miss; grouped as rebound.cjs.
const B = "body.mind.layers.motor.balance."; const V = "body.mind.layers.view.";
const groups = {};
for (const file of process.argv.slice(2)) { const all = require(require("path").resolve(file));
  for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const P = (r, q) => { const i = ix(q); if (!i) return null; let v = r[i]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) v = JSON.parse(v); return v; };
    const R = t.rows; let o = null, down = Infinity; for (let i = 1; i < R.length; i++) { if (o === null && P(R[i - 1], "script.orders.move") && !P(R[i], "script.orders.move") && R[i][0] > 3) o = R[i][0]; if (down === Infinity && P(R[i], V + "down")) down = R[i][0]; }
    if (o === null) continue;
    for (const sd of ["left", "right"]) { const l = (r) => (P(r, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
      for (let j = 1; j < R.length; j++) { if (R[j][0] < o - 1 || R[j][0] > down) continue; if (!(!l(R[j - 1]) && l(R[j]) && P(R[j], B + "step.running"))) continue;
        let e = j; while (e < R.length - 1 && l(R[e])) e++; if (e - j < 3) continue;
        const key = `${R[j][0] >= o ? "stop" : "run "} ${down - R[e][0] < 1 ? "down in 1 s" : "not        "}`; const g = groups[key] ??= { n: 0, frames: 0, ch: {}, miss: 0, half: { first: {}, second: {} } };
        g.n++;
        for (let q = j + 1; q <= e; q++) { const half = q - j > (e - j) / 2 ? "second" : "first"; const s = P(R[q], B + "plan.torques"); if (!s) continue;
          if (half === "second") { g.frames++; g.miss += P(R[q], B + "plan.missed")?.y ?? 0; }
          for (const part of s.split("|")) { const [name, ratio, tq, speed] = part.split(":"); if (!name.includes("." + sd + " ")) continue; const nm = name.replace("." + sd, "");
            const c = g.half[half][nm] ??= { n: 0, r: 0, at: 0, tq: 0, sp: 0 }; c.n++; c.r += +ratio; c.at += Math.abs(+ratio) >= 0.99 ? 1 : 0; c.tq += +tq; c.sp += +speed; } } } } } }
for (const [key, g] of Object.entries(groups).sort()) { console.log(`${key}: ${g.n} stances; second half's vertical miss ${(g.miss / g.frames).toFixed(0)} N`);
  for (const half of ["first", "second"]) for (const [nm, c] of Object.entries(g.half[half])) console.log(`   ${half.padEnd(6)} ${nm.padEnd(22)} over strength ${(c.r / c.n).toFixed(2).padStart(6)}  at it ${(100 * c.at / c.n).toFixed(0).padStart(3)}%  torque ${(c.tq / c.n).toFixed(0).padStart(5)}  speed ${(c.sp / c.n).toFixed(1)}`); }
