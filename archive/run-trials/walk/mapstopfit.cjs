const fs = require("fs"); const { lsq } = require("./mapfit-lib.cjs");
const rows = fs.readFileSync(process.argv[2], "utf8").trim().split("\n").map(JSON.parse).filter((d) => d.d.every(Number.isFinite));
const S = ["speed", "height", "vy", "pitch", "lean"]; const D = ["ahead", "lever", "spring s", "thrust", "lead s"]; const sc = [0.01, 0.01, 0.01, 0.01, 0.01];
for (const [lo, hi] of [[1.5, 5], [1.5, 2.6], [2.6, 5]]) { const p = rows.filter((d) => d.s[0] >= lo && d.s[0] < hi); if (p.length < 30) continue;
  const { W, se } = lsq(p.map((d) => [1, ...d.s, ...d.d]), p.map((d) => d.n));
  const row = (o) => D.map((n, k) => `${n} ${(W[1 + S.length + k][o] * sc[k]).toFixed(3)}±${(se[1 + S.length + k][o] * sc[k]).toFixed(3)}`).join(", ");
  const dv = p.map((d) => d.n[0] - d.s[0]); const mean = dv.reduce((a, b) => a + b, 0) / dv.length;
  console.log(`${lo}-${hi} m/s, ${p.length} stop steps, mean speed change a step ${mean.toFixed(3)}; per 0.01 of each offset:`);
  for (const [o, n] of [[0, "speed"], [3, "pitch"], [4, "lean"], [1, "height"]]) console.log(`   next ${n.padEnd(6)}: ` + row(o)); }
