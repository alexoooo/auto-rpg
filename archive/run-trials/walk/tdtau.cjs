// Flight-to-stance touchdowns at lo-hi m/s: the swing's share of its time at touchdown (underway.time / swing.seconds, the
// frame before), the landing place ahead of the centre against the held one (v 0.25 / 2), binned by the share.
const all = require(require("path").resolve(process.argv[2])); const lo = +(process.argv[3] ?? 1.5), hi = +(process.argv[4] ?? 3.5); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const bins = {};
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => !!P(r, ix, B + "reading.ends.foot." + sd + ".touching");
  for (let i = 1; i < rows.length; i++) for (const [sd, ot] of [["left", "right"], ["right", "left"]]) { if (!on(rows[i], sd) || on(rows[i - 1], sd) || on(rows[i - 1], ot)) continue;
    const c = P(rows[i], ix, B + "reading.centre"), v = P(rows[i], ix, B + "reading.velocity"), m = P(rows[i], ix, B + "reading.ends.foot." + sd + ".middle"); const sp = Math.hypot(v.x, v.z); if (!m || c.y < 0.8 || sp < lo || sp >= hi) continue;
    const time = P(rows[i - 1], ix, B + "step.underway.time"), secs = P(rows[i - 1], ix, B + "step.underway.swing.seconds"); if (time == null || !secs) continue; const tau = time / secs;
    const ahead = ((m.x - c.x) * v.x + (m.z - c.z) * v.z) / sp; const key = tau < 0.6 ? "a <0.6" : tau < 0.8 ? "b 0.6-0.8" : tau < 1 ? "c 0.8-1" : tau < 1.2 ? "d 1-1.2" : "e 1.2+";
    const x = (bins[key] ??= { n: 0, ahead: [], held: [], y: [] }); x.n++; x.ahead.push(ahead); x.held.push(sp * 0.125); x.y.push(c.y); } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[s.length >> 1].toFixed(3); };
for (const [k, x] of Object.entries(bins).sort()) console.log(`swing share ${k.slice(2).padEnd(8)} ${String(x.n).padStart(4)} touchdowns: landed ${med(x.ahead)} ahead, held ${med(x.held)}, centre ${med(x.y)}`);
