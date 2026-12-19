// next take-off = c + A s + B d, d the dithered offsets (landing ahead m, push lever m, spring time s): B causal.
const fs = require("fs"); const src = require("./mapfit-lib.cjs");
const rows = fs.readFileSync(process.argv[2], "utf8").trim().split("\n").map(JSON.parse).filter((d) => d.d.every(Number.isFinite));
const S = ["speed", "height", "vy", "pitch", "lean"]; const D = ["ahead", "lever", "spring s"]; const sc = [0.01, 0.01, 0.01];
for (const [lo, hi] of [[1.5, 2.6], [2.6, 3.2], [3.2, 5]]) { const p = rows.filter((d) => d.s[0] >= lo && d.s[0] < hi); if (p.length < 30) continue;
  const { W, se } = src.lsq(p.map((d) => [1, ...d.s, ...d.d]), p.map((d) => d.n));
  const row = (o) => D.map((n, k) => `${n} ${(W[1 + S.length + k][o] * sc[k]).toFixed(3)}±${(se[1 + S.length + k][o] * sc[k]).toFixed(3)}`).join(", ");
  console.log(`${lo}-${hi} m/s, ${p.length} steps; per 0.01 of each offset:`);
  for (const [o, n] of [[0, "speed"], [3, "pitch"], [4, "lean"], [1, "height"]]) console.log(`   next ${n.padEnd(6)}: ` + row(o)); }
