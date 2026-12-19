// The first same-foot touchdowns while running: rows from 0.25 s before to the touchdown, every 2 rows: the underway step's
// phase and foot, flown, each foot's load and height (middle.y), centre y and vy.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
let shown = 0;
for (const [name, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  let last = null, run = false;
  for (let k = 1; k < rows.length && shown < +(process.argv[3] ?? 4); k++) { const r = rows[k]; if (!run && P(r, ix, B + "step.running")) run = true; if (!run) continue;
    for (const sd of ["left", "right"]) if (on(r, sd) && !on(rows[k - 1], sd) && !on(r, sd === "left" ? "right" : "left")) {
      if (last === sd) { shown++; console.log(`${name.slice(0, 8)} ${sd} again at ${r[0].toFixed(2)}`);
        for (let j = Math.max(0, k - 36); j <= k; j += 3) { const q = rows[j]; const u = P(q, ix, B + "step.underway") ?? {};
          const L = P(q, ix, B + "reading.ends.foot.left.middle"), R = P(q, ix, B + "reading.ends.foot.right.middle"); const c = P(q, ix, B + "reading.centre"), v = P(q, ix, B + "reading.velocity");
          console.log(`  ${q[0].toFixed(3)} ${u.phase ?? "?"} ${u.swing?.foot ?? ""} flown ${u.flown} t ${u.time?.toFixed?.(2)} | L ${(P(q, ix, B + "reading.ends.foot.left.load") ?? 0).toFixed(2)} ${L?.y?.toFixed(2)} R ${(P(q, ix, B + "reading.ends.foot.right.load") ?? 0).toFixed(2)} ${R?.y?.toFixed(2)} | c ${c.y.toFixed(2)} vy ${v.y.toFixed(2)}`); } }
      last = sd; } } }
