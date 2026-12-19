// Running stances on the load reading: the plan's ask (plan.dbg, 79 x its acceleration) against what the ground gave (the
// centre's acceleration, 79 x), along and up, by tenths; and the frame lag that best matches the given to the asked.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const T = Array.from({ length: 10 }, () => ({ upAsk: [], upGot: [] })); const err = Array(8).fill(0), errA = Array(8).fill(0); let n = 0;
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 8; i < rows.length; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
    let j = i; while (j + 1 < rows.length && on(rows[j + 1], sd)) j++; if (rows[j][0] - rows[i][0] < 0.08 || !P(rows[i], ix, B + "step.running") || P(rows[i], ix, B + "reading.centre").y < 0.75) { i = j; continue; }
    const v0 = P(rows[i], ix, B + "reading.velocity"), sp = Math.hypot(v0.x, v0.z); if (sp < 1.4) { i = j; continue; } const ux = v0.x / sp, uz = v0.z / sp;
    const ask = (k) => { const d = P(rows[k], ix, B + "plan.dbg"); return d && d.length ? [79 * d[0], 79 * d[3]] : null; };
    for (let k = i + 1; k <= j; k++) { if (on(rows[k], ot)) continue; const v = P(rows[k], ix, B + "reading.velocity"), w = P(rows[k - 1], ix, B + "reading.velocity"), dt = rows[k][0] - rows[k - 1][0];
      const gotA = 79 * ((v.x - w.x) * ux + (v.z - w.z) * uz) / dt, gotU = 79 * ((v.y - w.y) / dt + 9.81);
      const x = T[Math.min(9, Math.floor(10 * (k - i) / (j - i + 1)))]; const a0 = ask(k); if (a0) { x.upAsk.push(a0[1]); x.upGot.push(gotU); }
      let ok = true; const as = []; for (let d = 0; d < 8; d++) { const a = ask(k - d); if (!a) { ok = false; break; } as.push(a); }
      if (ok) { n++; for (let d = 0; d < 8; d++) { err[d] += (as[d][1] - gotU) ** 2; errA[d] += (as[d][0] - gotA) ** 2; } } } i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(0) : "-"; };
console.log("asked up   " + T.map((x) => med(x.upAsk).padStart(6)).join("")); console.log("given up   " + T.map((x) => med(x.upGot).padStart(6)).join(""));
console.log("rms up by lag (frames 0..7):    " + err.map((e) => Math.sqrt(e / n).toFixed(0)).join(" "));
console.log("rms along by lag (frames 0..7): " + errA.map((e) => Math.sqrt(e / n).toFixed(0)).join(" "), "over", n);
