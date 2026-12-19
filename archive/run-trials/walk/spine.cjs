// Running single-support stances at 1.4+ m/s (or "walk"), by tenths: for each spine freedom (plan.spine, the channel order),
// the share of steps its commanded torque stood at its strength (97%+) and the share it stood within 2 degrees of a stop.
const all = require(require("path").resolve(process.argv[2])); const walk = process.argv[3] === "walk"; const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const N = ["lumbar 1", "lumbar 2", "lumbar 3", "thoracic 1", "thoracic 2", "thoracic 3"]; const T = N.map(() => Array.from({ length: 10 }, () => ({ n: 0, sat: 0, stop: 0, cmd: [] })));
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 1; i < rows.length - 1; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
    let j = i; while (j + 1 < rows.length - 1 && on(rows[j + 1], sd)) j++; if (rows[j][0] - rows[i][0] < 0.08 || !!P(rows[i], ix, B + "step.running") === walk || P(rows[i], ix, B + "reading.centre").y < 0.75) { i = j; continue; }
    const v0 = P(rows[i], ix, B + "reading.velocity"), sp = Math.hypot(v0.x, v0.z); if (walk ? sp < 0.5 || sp > 1.4 : sp < 1.4) { i = j; continue; }
    for (let k = i; k <= j; k++) { if (on(rows[k], ot)) continue; const a = P(rows[k], ix, B + "plan.spine"); if (!a) continue; const tenth = Math.min(9, Math.floor(10 * (k - i) / (j - i + 1)));
      for (let c = 0; c < 6; c++) { const x = T[c][tenth]; x.n++; if (Math.abs(a[4 * c]) >= 0.97 * a[4 * c + 2]) x.sat++; if (a[4 * c + 3] <= 2) x.stop++; x.cmd.push(a[4 * c] / a[4 * c + 2]); } } i = j; } }
N.forEach((n, c) => { console.log(n.padEnd(11) + "at strength" + T[c].map((x) => (x.n ? Math.round(100 * x.sat / x.n) + "%" : "-").padStart(6)).join(""));
  console.log("".padEnd(11) + "at a stop  " + T[c].map((x) => (x.n ? Math.round(100 * x.stop / x.n) + "%" : "-").padStart(6)).join("")); });
