// Single stances at 2.5+ m/s running, by tenth of the stance and then the flight: the other (swing) foot's sole middle
// ahead of the centre along the velocity, m (median), its speed along relative to the body's, m/s, and its height, m.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const T = Array.from({ length: 12 }, () => ({ a: [], s: [], h: [] }));
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 1; i < rows.length - 1; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
    let j = i; while (j + 1 < rows.length - 1 && (on(rows[j + 1], sd) || (j + 2 < rows.length && on(rows[j + 2], sd)))) j++;
    let e = j; while (e + 1 < rows.length - 1 && !on(rows[e + 1], ot) && !on(rows[e + 1], sd)) e++;
    const v0 = P(rows[i], ix, B + "reading.velocity"); if (!P(rows[i], ix, B + "step.running") || Math.hypot(v0.x, v0.z) < 2.5 || rows[j][0] - rows[i][0] < 0.08) { i = j; continue; }
    const add = (k, b) => { const r = rows[k]; const c = P(r, ix, B + "reading.centre"), v = P(r, ix, B + "reading.velocity"); const sp = Math.hypot(v.x, v.z);
      const m = P(r, ix, B + "reading.ends.foot." + ot + ".middle"), m0 = P(rows[k - 1], ix, B + "reading.ends.foot." + ot + ".middle"); const dt = r[0] - rows[k - 1][0];
      T[b].a.push(((m.x - c.x) * v.x + (m.z - c.z) * v.z) / sp); T[b].s.push((((m.x - m0.x) * v.x + (m.z - m0.z) * v.z) / sp) / dt - sp); T[b].h.push(m.y); };
    for (let k = i; k <= j; k++) add(k, Math.min(9, Math.floor(10 * (k - i) / (j - i + 1))));
    for (let k = j + 1; k <= e; k++) add(k, k - j <= (e - j) / 2 ? 10 : 11); i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
console.log("tenth      " + [..."0123456789"].map((x) => x.padStart(6)).join("") + "  fl1   fl2");
console.log("ahead m    " + T.map((x) => med(x.a).toFixed(2).padStart(6)).join(""));
console.log("rel m/s    " + T.map((x) => med(x.s).toFixed(1).padStart(6)).join(""));
console.log("height m   " + T.map((x) => med(x.h).toFixed(2).padStart(6)).join(""));
