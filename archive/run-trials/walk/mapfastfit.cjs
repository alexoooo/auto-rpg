// Fits the fast row's dithered steps by band: the next take-off's speed, pitch, height and lean, and whether the landing bounced
// and whether the trial went down within 1 s, per 0.01 of each dither (the state at take-off held); then bounced against the
// state at touchdown (sole's speed down relative to the centre, knee bend, landing ahead).
const fs = require("fs"); const { lsq } = require("./mapfit-lib.cjs");
const rows = process.argv.slice(2).flatMap((f) => fs.readFileSync(f, "utf8").trim().split("\n").filter(Boolean).map(JSON.parse))
  .filter((d) => d.d.every(Number.isFinite));
const D = ["ahead", "lever", "spring s", "thrust", "lead s"];
const f = (x, e) => `${x >= 0 ? "+" : ""}${x.toFixed(3)}±${e.toFixed(3)}${Math.abs(x) > 2 * e ? "*" : ""}`;
for (const [lo, hi] of [[2, 3], [3, 3.5], [3.5, 6], [3, 6]]) { const p = rows.filter((d) => d.s[0] >= lo && d.s[0] < hi); if (p.length < 40) continue;
  const Y = p.map((d) => [d.n[0], d.n[3], d.n[1], d.n[4], d.bounced ? 1 : 0, d.down ? 1 : 0]);
  const { W, se } = lsq(p.map((d) => [1, ...d.s, ...d.d]), Y);
  const mean = (k) => (Y.reduce((a, y) => a + y[k], 0) / Y.length).toFixed(3);
  console.log(`${lo}-${hi} m/s: ${p.length} steps, bounced ${mean(4)}, down within 1 s ${mean(5)}; per 0.01 of each offset:`);
  for (const [o, n] of [[0, "speed"], [1, "pitch"], [2, "height"], [3, "lean"], [4, "bounced"], [5, "down"]])
    console.log(`   next ${n.padEnd(7)}: ` + D.map((nm, k) => `${nm} ${f(W[6 + k][o] * 0.01, se[6 + k][o] * 0.01)}`).join(", "));
  const q = p.filter((d) => d.td.every(Number.isFinite)); const T = ["soleDown m/s", "knee deg", "ahead m", "speed"];
  const r = lsq(q.map((d) => [1, ...d.td, d.s[0]]), q.map((d) => [d.bounced ? 1 : 0]));
  console.log("   bounced by touchdown: " + T.map((n, k) => `${n} ${f(r.W[1 + k][0], r.se[1 + k][0])}`).join(", "));
  const avg = (sel, k) => { const a = q.filter(sel); return a.length ? (a.reduce((s, d) => s + d.td[k], 0) / a.length).toFixed(3) : "-"; };
  console.log(`   touchdown means, bounced / not: soleDown ${avg((d) => d.bounced, 0)} / ${avg((d) => !d.bounced, 0)}, knee ${avg((d) => d.bounced, 1)} / ${avg((d) => !d.bounced, 1)}, ahead ${avg((d) => d.bounced, 2)} / ${avg((d) => !d.bounced, 2)}`); }
