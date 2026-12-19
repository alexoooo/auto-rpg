// Running stances on the load reading at 1.4+ m/s: by tenths of the stance, each bearing channel's torque the solve
// commanded (row r) against what its muscles pulled over the next step (row r+1), N m, and its strength (plan.pull).
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const N = ["hip flexion", "hip abduction", "hip internal rotation", "knee flexion", "ankle dorsiflexion", "ankle inversion"];
const C = N.map(() => Array.from({ length: 10 }, () => ({ cmd: [], got: [], str: [], lo: [], hi: [] })));
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 1; i < rows.length - 1; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
    let j = i; while (j + 1 < rows.length - 1 && on(rows[j + 1], sd)) j++; if (rows[j][0] - rows[i][0] < 0.08 || !P(rows[i], ix, B + "step.running") || P(rows[i], ix, B + "reading.centre").y < 0.75) { i = j; continue; }
    const v0 = P(rows[i], ix, B + "reading.velocity"); if (Math.hypot(v0.x, v0.z) < 1.4) { i = j; continue; }
    for (let k = i; k <= j; k++) { if (on(rows[k], ot)) continue; const a = P(rows[k], ix, B + "plan.pull"), b = P(rows[k + 1], ix, B + "plan.pull");
      if (!a || !b || a[0] !== (sd === "left" ? 0 : 1) || b[0] !== a[0]) continue; const tenth = Math.min(9, Math.floor(10 * (k - i) / (j - i + 1)));
      for (let c = 0; c < 6; c++) { const x = C[c][tenth]; x.cmd.push(a[1 + 5 * c]); x.got.push(b[2 + 5 * c]); x.str.push(a[3 + 5 * c]); x.lo.push(a[4 + 5 * c]); x.hi.push(a[5 + 5 * c]); } } i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(0) : "-"; };
N.forEach((n, c) => { console.log(n + " (" + C[c][5].cmd.length + " at tenth 5)"); for (const k of ["cmd", "got", "str", "lo", "hi"]) console.log("  " + k.padEnd(5) + C[c].map((x) => med(x[k]).padStart(6)).join("")); });
