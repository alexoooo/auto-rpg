// Running swings at 2+ m/s by tenths of their planned time: the swinging sole's middle ahead of the centre along the run and its
// height, the centre's height, and the aim ahead of the centre; the swings that touch before 0.95 of their time apart.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const G = { early: Array.from({ length: 10 }, () => ({ a: [], h: [], c: [], aim: [] })), late: Array.from({ length: 10 }, () => ({ a: [], h: [], c: [], aim: [] })) }; const n = { early: 0, late: 0 };
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  let i = 1; while (i < rows.length) { const foot = P(rows[i], ix, B + "step.underway.swing.foot"); if (!foot || !P(rows[i], ix, B + "step.running") || foot === P(rows[i - 1], ix, B + "step.underway.swing.foot")) { i++; continue; }
    let j = i; while (j + 1 < rows.length && P(rows[j + 1], ix, B + "step.underway.swing.foot") === foot && P(rows[j + 1], ix, B + "step.underway.time") >= P(rows[j], ix, B + "step.underway.time")) j++;
    const sd = foot.replace("foot.", ""); const v = P(rows[i], ix, B + "reading.velocity"), sp = Math.hypot(v.x, v.z);
    const land = rows.findIndex((r, k) => k > i && k <= j + 1 && P(r, ix, B + "reading.ends.foot." + sd + ".touching") && P(r, ix, B + "step.underway.time") > 0.08);
    if (sp >= 2 && land > 0 && P(rows[land], ix, B + "reading.centre").y > 0.75) { const sec = P(rows[land - 1], ix, B + "step.underway.swing.seconds"); const prog = P(rows[land - 1], ix, B + "step.underway.time") / sec;
      const g = prog < 0.95 ? "early" : "late"; n[g]++; const ux = v.x / sp, uz = v.z / sp;
      for (let k = i; k < land; k++) { const r = rows[k], c = P(r, ix, B + "reading.centre"), f = P(r, ix, B + "reading.ends.foot." + sd + ".middle"), to = P(r, ix, B + "step.underway.swing.to"); const tm = P(r, ix, B + "step.underway.time") / P(r, ix, B + "step.underway.swing.seconds");
        const x = G[g][Math.min(9, Math.floor(10 * tm))]; x.a.push((f.x - c.x) * ux + (f.z - c.z) * uz); x.h.push(f.y); x.c.push(c.y); if (to) x.aim.push((to[0] - c.x) * ux + (to[1] - c.z) * uz); } }
    i = j + 1; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(2) : "-"; };
for (const g of ["early", "late"]) { console.log(`${g === "early" ? "touched before 0.95 of its time" : "touched on time"}: ${n[g]}`);
  console.log("  tenth: " + G[g].map((x, k) => `${k}: sole ${med(x.a)} up ${med(x.h)} | centre ${med(x.c)} | aim ${med(x.aim)}`).join("\n  tenth: ")); }
