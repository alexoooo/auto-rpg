// Distinct falling plays over five overlapping draw sets (set K played starts K..K+4, ×1e-6 m): for each trial, the fewest
// starts whose sets explain where it fell, each start's falls counted once. Arguments: the five drills, set 0 first.
const sets = process.argv.slice(2);
const per = {};
sets.forEach((s, K) => {
  const d = require(require("path").resolve(`.tmp/hub/man-run-flying-mxrnkelf/drill-${s}.json`));
  for (const [k, v] of Object.entries(d.feet)) (per[k.split(" ")[1]] ??= [])[K] = Math.round((v.stopDown ?? 0) * 5);
});
let total = 0, all = 0;
for (const [id, n] of Object.entries(per)) {
  all += n.reduce((a, b) => a + b, 0);
  if (n.every((x) => !x)) continue;
  // Search the fewest falling starts 0..8 whose count in each set K (starts K..K+4) is that set's.
  let best = null;
  for (let mask = 0; mask < 512; mask++) {
    const on = [...Array(9).keys()].filter((i) => mask >> i & 1);
    if (best && on.length >= best.length) continue;
    if (n.every((c, K) => on.filter((i) => i >= K && i <= K + 4).length === c)) best = on;
  }
  total += best ? best.length : NaN;
  console.log(id, n.join(" "), "starts", best ? best.join(",") : "none fits");
}
console.log("counted", all, "distinct", total, "of", Object.keys(per).length * 9);
