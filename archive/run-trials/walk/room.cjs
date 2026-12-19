// Single-support running stances at lo-hi m/s by tenths: each bearing channel's torque over its strength that way (+ toward
// the channel's positive motion), median.
const all = require(require("path").resolve(process.argv[2])); const lo = +(process.argv[3] ?? 1.5), hi = +(process.argv[4] ?? 3.5); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const T = {};
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const on = (r, sd) => !!P(r, ix, B + "reading.ends.foot." + sd + ".touching");
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 1; i < rows.length; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd)) continue; let j = i; while (j + 1 < rows.length && on(rows[j + 1], sd)) j++;
    const c0 = P(rows[i], ix, B + "reading.centre"); const v = P(rows[i], ix, B + "reading.velocity"); const sp = Math.hypot(v.x, v.z);
    if (rows[j][0] - rows[i][0] < 0.08 || c0.y < 0.75 || sp < lo || sp >= hi) { i = j; continue; }
    for (let k = i; k <= j; k++) { if (on(rows[k], ot)) continue; const tenth = Math.min(9, Math.floor(10 * (k - i) / (j - i + 1)));
      for (const e of String(rows[k][ix(B + "reading.shortfall.room")] ?? "").split(";")) { const [nm, x] = e.split("|"); if (!nm || !nm.includes("." + sd)) continue; const key = nm.replace("." + sd, ""); ((T[key] ??= Array.from({ length: 10 }, () => []))[tenth]).push(+x); } } i = j; } }
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1].toFixed(2) : "-"; };
for (const [k, ts] of Object.entries(T)) console.log(k.padEnd(24) + ts.map((x) => med(x).padStart(7)).join(""));
