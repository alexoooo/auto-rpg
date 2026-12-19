// Single-support running stances at lo-hi m/s by tenths: where the solve asks the ground's force to act (`shortfall.cop`), from
// the bearing sole's middle along the run, m (+ toward the toes), median.
const all = require(require("path").resolve(process.argv[2])); const lo = +(process.argv[3] ?? 1.5), hi = +(process.argv[4] ?? 3.5); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const T = Array.from({ length: 10 }, () => []);
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => !!P(r, ix, B + "reading.ends.foot." + sd + ".touching");
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 1; i < rows.length; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue; let j = i; while (j + 1 < rows.length && on(rows[j + 1], sd)) j++;
    const c0 = P(rows[i], ix, B + "reading.centre"); const v = P(rows[i], ix, B + "reading.velocity"); const sp = Math.hypot(v.x, v.z);
    if (rows[j][0] - rows[i][0] < 0.08 || c0.y < 0.75 || sp < lo || sp >= hi) { i = j; continue; } const hx = v.x / sp, hz = v.z / sp;
    for (let k = i + 1; k <= j; k++) { if (on(rows[k], ot)) continue; const s = String(rows[k - 1][ix(B + "reading.shortfall.cop")] ?? ""); const m = P(rows[k], ix, B + "reading.ends.foot." + sd + ".middle"); if (!s || !m) continue;
      const [x, z] = s.split(";")[0].split("|").map(Number); T[Math.min(9, Math.floor(10 * (k - i) / (j - i + 1)))].push((x - m.x) * hx + (z - m.z) * hz); } i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(3) : "-"; };
console.log("asked cop " + T.map((x) => med(x).padStart(7)).join(""));
