// Per probe: how many trials reach 2, 3 and 4 m/s (reach2/3/4 present), their mean times, and covered1-3, from look.json.
const base = "C:/Users/ostro/RustroverProjects/auto-rpg/.tmp/hub/man-run-balance-mxp5uul1/";
for (const p of process.argv.slice(2)) {
  let feet; try { feet = Object.values(require(base + p + "/look.json").rungs)[0].feet; } catch { console.log(p, "-"); continue; }
  const ts = Object.values(feet);
  const stat = (k) => { const v = ts.map((t) => t[k]).filter((x) => x != null); return v.length ? `${v.length} ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2)}` : "0 -"; };
  console.log(p.padEnd(20), "reach2", stat("reach2").padEnd(8), "reach3", stat("reach3").padEnd(8), "reach4", stat("reach4").padEnd(8),
    "cov1", stat("covered1").split(" ")[1], "cov2", stat("covered2").split(" ")[1], "cov3", stat("covered3").split(" ")[1]);
}
