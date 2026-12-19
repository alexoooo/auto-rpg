// Running stances from the balance's own pitch momentum reading (L along the velocity's right): by side, by the trial's first flying foot, and per trial the alternation.
const all = require(require("path").resolve(process.argv[2])); const lo = +(process.argv[3] ?? 1), hi = +(process.argv[4] ?? 2.3);
const B = "body.mind.layers.motor.balance."; const V = "body.mind.layers.view.segments.";
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) v = JSON.parse(v); return v; };
const S = [], first = {}; const r0 = (r) => r[0];
for (const [id, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
  const pitch = (r) => { const L = P(r, ix, B + "reading.momentum"), v = P(r, ix, B + "reading.velocity"), s = Math.hypot(v.x, v.z); return (L.x * v.z - L.z * v.x) / s; };
  for (const side of ["left", "right"]) { const key = B + "reading.ends.foot." + side + ".touching", other = B + "reading.ends.foot." + (side === "left" ? "right" : "left") + ".touching";
    for (let i = 1; i < rows.length; i++) { const r = rows[i]; if (!P(r, ix, key) || P(rows[i - 1], ix, key) || P(r, ix, B + "step.running") === false) continue;
      let j = i; while (j + 1 < rows.length && P(rows[j + 1], ix, key)) j++; const T = r0(rows[j]) - r0(r) + 1 / 120; if (T < 0.1) continue;
      const v = P(r, ix, B + "reading.velocity"), sp = Math.hypot(v.x, v.z);
      S.push({ id, side, t: i, sp, T, L0: pitch(r), moment: (pitch(rows[j]) - pitch(r)) / T }); } } }
for (const s of S.slice().sort((a, b) => a.t - b.t)) first[s.id] ??= s.side;
const B2 = S.filter((s) => s.sp >= lo && s.sp <= hi); const mean = (a, k) => a.reduce((p, x) => p + x[k], 0) / a.length;
console.log("first foot: " + JSON.stringify(Object.values(first).reduce((m, s) => (m[s] = (m[s] || 0) + 1, m), {})) + `; ${B2.length} stances at ${lo}-${hi} m/s`);
for (const side of ["left", "right"]) for (const own of [true, false]) { const a = B2.filter((s) => s.side === side && (first[s.id] === side) === own);
  console.log(`${side}, ${own ? "the first foot" : "the other foot"}: n ${a.length}, moment ${mean(a, "moment").toFixed(1)}, L0 ${mean(a, "L0").toFixed(1)}`); }
// Per trial: left mean minus right mean.
const per = {}; for (const s of B2) { const p = (per[s.id] ??= { left: [], right: [] }); p[s.side].push(s.moment); }
const d = Object.entries(per).filter(([, p]) => p.left.length >= 2 && p.right.length >= 2).map(([id, p]) => ({ id: id.slice(0, 8), first: first[id], d: p.left.reduce((a, b) => a + b, 0) / p.left.length - p.right.reduce((a, b) => a + b, 0) / p.right.length }));
d.sort((a, b) => a.d - b.d); console.log("left minus right by trial: " + d.map((x) => `${x.id}(${x.first[0]}) ${x.d.toFixed(0)}`).join(", "));
// The limp: per trial, the side pitching forward less the one pitching back, mean over trials with both sides read.
const limp = Object.values(per).filter((p) => p.left.length >= 2 && p.right.length >= 2).map((p) => { const m = (a) => a.reduce((x, y) => x + y, 0) / a.length; return Math.abs(m(p.left) - m(p.right)); });
console.log(`limp: ${limp.length} trials, mean ${(limp.reduce((a, b) => a + b, 0) / limp.length).toFixed(1)} N m, median ${limp.sort((a, b) => a - b)[limp.length >> 1].toFixed(1)}`);
// Successive stances' moments in a trial (within 0.45 s): lag-1 correlation; a limp reads near -1.
const gaps = []; const GAP = +(process.env.GAP ?? 40);
const byT = {}; for (const s of B2) (byT[s.id] ??= []).push(s); const pr = [];
for (const a of Object.values(byT)) { a.sort((x, y) => x.t - y.t); for (let k = 0; k + 1 < a.length; k++) if (a[k].side !== a[k + 1].side && (a[k + 1].t - a[k].t) < GAP * 2) pr.push([a[k].moment, a[k + 1].moment]); }
const mx = pr.reduce((s, p) => s + p[0], 0) / pr.length, my = pr.reduce((s, p) => s + p[1], 0) / pr.length;
let sxy = 0, sxx = 0, syy = 0; for (const [x, y] of pr) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
console.log(`successive stances: ${pr.length} pairs, moment sd ${Math.sqrt(sxx / pr.length).toFixed(0)} N m, lag-1 r ${(sxy / Math.sqrt(sxx * syy)).toFixed(2)}`);
for (const lag of [1, 2, 3, 4]) { const q = []; for (const a of Object.values(byT)) for (let k = 0; k + lag < a.length; k++) { let ok = true; for (let j = k; j < k + lag; j++) if (a[j + 1].t - a[j].t >= GAP * 2) ok = false; if (ok) q.push([a[k].moment, a[k + lag].moment]); }
  const mx = q.reduce((s, p) => s + p[0], 0) / q.length, my = q.reduce((s, p) => s + p[1], 0) / q.length; let a = 0, b = 0, c = 0; for (const [x, y] of q) { a += (x - mx) * (y - my); b += (x - mx) ** 2; c += (y - my) ** 2; }
  process.stdout.write(`lag ${lag}: r ${(a / Math.sqrt(b * c)).toFixed(2)} (${q.length})  `); } console.log();
