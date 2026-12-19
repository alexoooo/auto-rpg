// Single-support running stances by tenths: the plan's place and velocity along the run against the body's centre's.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const T = Array.from({ length: 10 }, () => ({ dr: [], dv: [], dy: [], bodyPast: [], planPast: [], fx: [], fy: [], len: [], ax: [], ay: [], am: [] }));
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => !!P(r, ix, B + "reading.ends.foot." + sd + ".touching");
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 1; i < rows.length; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
    let j = i; while (j + 1 < rows.length && on(rows[j + 1], sd)) j++; if (rows[j][0] - rows[i][0] < 0.08 || !P(rows[i], ix, B + "step.running") || P(rows[i], ix, B + "reading.centre").y < 0.75) { i = j; continue; }
    const v0 = P(rows[i], ix, B + "reading.velocity"), sp = Math.hypot(v0.x, v0.z); if (sp < 1.4) { i = j; continue; } const ux = v0.x / sp, uz = v0.z / sp;
    for (let k = i; k <= j; k++) { const c = P(rows[k], ix, B + "reading.centre"), a = P(rows[k], ix, B + "plan.at"), v = P(rows[k], ix, B + "reading.velocity"), u = P(rows[k], ix, B + "plan.velocity"), f = P(rows[k], ix, B + "reading.ends.foot." + sd + ".middle");
       const x = T[Math.min(9, Math.floor(10 * (k - i) / (j - i + 1)))];
      x.dr.push((a.x - c.x) * ux + (a.z - c.z) * uz); x.dv.push((u.x - v.x) * ux + (u.z - v.z) * uz); x.dy.push(a.y - c.y);
      if (k > i) { const w = P(rows[k - 1], ix, B + "reading.velocity"), dt = rows[k][0] - rows[k - 1][0]; x.fx.push(79 * ((v.x - w.x) * ux + (v.z - w.z) * uz) / dt); x.fy.push(79 * ((v.y - w.y) / dt + 9.81)); }
      { const d = P(rows[k], ix, B + "plan.dbg"); if (d && d.length) { x.ax.push(79 * d[0]); x.ay.push(79 * d[3]); x.am.push(79 * d[2]); } }
      x.len.push(Math.hypot(c.x - f.x, c.y - f.y, c.z - f.z)); x.bodyPast.push((c.x - f.x) * ux + (c.z - f.z) * uz); x.planPast.push((a.x - f.x) * ux + (a.z - f.z) * uz); } i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(3) : "-"; };
console.log("tenth | body past the sole, m | given along the run, N | given up, N | leg, m | asked along, N | asked up, N | of it the pitch term, N");
T.forEach((x, k) => console.log(`${k} | ${med(x.bodyPast)} | ${med(x.fx)} | ${med(x.fy)} | ${med(x.len)} | ${med(x.ax)} | ${med(x.ay)} | ${med(x.am)}`));
