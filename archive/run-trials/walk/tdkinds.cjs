// Every touchdown at lo+ m/s, upright (centre over 0.8): its place ahead of the centre, binned, over the whole run and in the
// last 1.5 s before the first fall (centre under 0.75), with whether the same foot lifted under 0.15 s before (a retouch).
const all = require(require("path").resolve(process.argv[2])); const lo = +(process.argv[3] ?? 1.4); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const bin = (a) => a < -0.3 ? "a behind past 0.3" : a < 0 ? "b behind 0-0.3" : a < 0.12 ? "c under 0-0.12" : a < 0.35 ? "d ahead 0.12-0.35" : "e ahead past 0.35";
const S = { all: {}, last: {} }; let nAll = 0, nLast = 0; const re = { all: 0, last: 0 };
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => !!P(r, ix, B + "reading.ends.foot." + sd + ".touching");
  const fallAt = rows.find((r) => P(r, ix, B + "reading.centre")?.y < 0.75)?.[0] ?? Infinity; const lifted = { left: -1, right: -1 };
  for (let i = 1; i < rows.length; i++) for (const sd of ["left", "right"]) { if (!on(rows[i], sd) && on(rows[i - 1], sd)) lifted[sd] = rows[i][0]; if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue;
    const c = P(rows[i], ix, B + "reading.centre"), v = P(rows[i], ix, B + "reading.velocity"), m = P(rows[i], ix, B + "reading.ends.foot." + sd + ".middle"); const sp = Math.hypot(v.x, v.z); if (!m || c.y < 0.8 || sp < lo || rows[i][0] > fallAt) continue;
    const a = ((m.x - c.x) * v.x + (m.z - c.z) * v.z) / sp; const retouch = rows[i][0] - lifted[sd] < 0.15; const k = bin(a) + (retouch ? " (retouch)" : "");
    S.all[k] = (S.all[k] ?? 0) + 1; nAll++; if (fallAt - rows[i][0] < 1.5) { S.last[k] = (S.last[k] ?? 0) + 1; nLast++; } } }
for (const k of [...new Set([...Object.keys(S.all), ...Object.keys(S.last)])].sort()) console.log(`${k.slice(2).padEnd(30)} all ${(100 * (S.all[k] ?? 0) / nAll).toFixed(1).padStart(5)}%   last 1.5 s before a fall ${(100 * (S.last[k] ?? 0) / nLast).toFixed(1).padStart(5)}%`);
console.log(`touchdowns: ${nAll} all, ${nLast} in the last 1.5 s`);
