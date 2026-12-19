// Walk traces compared: single-support spells (one foot loaded) by length, the median |plan.missed| N and |plan - centre| m
// over walking frames, the centre's median height, before each trial's fall or end.
const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { const i = ix(q); if (!i) return null; let v = r[i]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
for (const f of process.argv.slice(2)) { const all = require(require("path").resolve(f)); const spells = []; const miss = []; const lead = []; const hs = [];
  for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const dt = rows[1][0] - rows[0][0];
    const k = rows.findIndex((r) => r[0] > 1 && P(r, ix, B + "reading.centre")?.y < 0.6); const end = k < 0 ? rows.length - 1 : k;
    let run = 0;
    for (let i = 120; i < end; i++) { const r = rows[i]; const n = ["left", "right"].filter((sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33).length;
      if (n === 1) run++; else { if (run > 0) spells.push(run * dt); run = 0; }
      const v = P(r, ix, B + "reading.velocity"); if (Math.hypot(v.x, v.z) < 0.3) continue;
      const m = P(r, ix, B + "plan.missed"); const c = P(r, ix, B + "reading.centre"); const pl = P(r, ix, B + "reading.plan");
      if (m) miss.push(Math.hypot(m.x, m.y, m.z)); if (pl) lead.push(Math.hypot(pl.x - c.x, pl.z - c.z)); hs.push(c.y); } }
  const q = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(p * (s.length - 1))]; };
  console.log(f.split("/").pop(), "single-support s: median", med(spells).toFixed(3), "90%", q(spells, 0.9).toFixed(3), "99%", q(spells, 0.99).toFixed(3), "n", spells.length,
    "| missed N median", med(miss).toFixed(0), "90%", q(miss, 0.9).toFixed(0), "| plan-centre m median", med(lead).toFixed(3), "90%", q(lead, 0.9).toFixed(3), "| height", med(hs).toFixed(3)); }
