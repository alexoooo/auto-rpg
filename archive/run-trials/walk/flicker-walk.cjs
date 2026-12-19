// Touchdowns in a running step: how many hold less than `short` s before the sole leaves again, by speed.
const all = require(require("path").resolve(process.argv[2])); const short = +(process.argv[3] || 0.03); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && v[0] === "{") { try { v = JSON.parse(v); } catch { v = null; } } return v; };
let n = 0, flick = 0, refl = 0; const bySpeed = {};
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  for (const side of ["left", "right"]) { const key = B + "reading.ends.foot." + side + ".touching";
    for (let i = 1; i < rows.length; i++) { if (!P(rows[i], ix, key) || P(rows[i - 1], ix, key) || (P(rows[i], ix, B + "step.running") === false) !== (process.env.WALK === "1")) continue;
      // a fresh touchdown: the sole off for at least 0.05 s before
      let k = i - 1, off = 0; while (k > 0 && !P(rows[k], ix, key)) { off = rows[i][0] - rows[k][0]; k--; } if (off < 0.05) continue;
      let j = i; while (j + 1 < rows.length && P(rows[j + 1], ix, key)) j++; const held = rows[j][0] - rows[i][0] + (rows[1][0] - rows[0][0]);
      const v = P(rows[i], ix, B + "reading.velocity"); const sp = Math.hypot(v.x, v.z); const band = sp < 1 ? "<1" : sp < 1.5 ? "1-1.5" : sp < 2 ? "1.5-2" : "2+";
      bySpeed[band] ??= [0, 0]; bySpeed[band][0]++; n++;
      if (held < short) { flick++; bySpeed[band][1]++; let m = j + 1, back = false; while (m < rows.length && rows[m][0] - rows[j][0] < 0.1) { if (P(rows[m], ix, key)) back = true; m++; } if (back) refl++; } } } }
console.log(`touchdowns ${n}; held under ${short}s: ${flick} (${(100 * flick / n).toFixed(0)}%), of which touched again within 0.1 s: ${refl}`);
console.log(Object.entries(bySpeed).map(([b, [a, f]]) => `${b} m/s ${f}/${a}`).join(", "));
