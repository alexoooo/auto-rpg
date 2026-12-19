// Flights after the stop's order: count by length, with the speed and the centre's top; and the next landing's sole ahead.
const A = require(require("path").resolve(process.argv[2]));
const B = "body.mind.layers.motor.balance.";
const hist = { short: 0, mid: 0, long: 0 };
const longs = [];
for (const [id, t] of Object.entries(A)) {
  const ix = (q) => t.paths.indexOf(q) + 1;
  const R = t.rows;
  const d = R.findIndex((r) => String(r[ix("body.mind.layers.view.down")]) === "true");
  if (d >= 0 && d < 1800) continue;
  const load = (j, s) => +(R[j][ix(B + "reading.ends.foot." + s + ".load")] ?? 0) > 0;
  let a = -1;
  for (let j = 1800; j < Math.min(R.length, 2200); j++) {
    const air = !load(j, "left") && !load(j, "right");
    if (air && a < 0) a = j;
    if (!air && a >= 0) {
      const n = j - a;
      const v = JSON.parse(R[a][ix(B + "reading.velocity")]);
      const sp = Math.hypot(v.x, v.z);
      let top = 0;
      for (let k = a; k < j; k++) top = Math.max(top, JSON.parse(R[k][ix(B + "reading.centre")]).y);
      if (n < 10) hist.short++; else if (n < 20) hist.mid++; else { hist.long++; longs.push(`${id.slice(0, 6)}@${a - 1800} ${n}f v${sp.toFixed(1)} top${top.toFixed(2)}${d >= 0 ? " DOWN " + (d - 1800) : ""}`); }
      a = -1;
    }
  }
}
console.log(process.argv[2].slice(-17, -5), JSON.stringify(hist));
console.log(longs.join("\n"));
