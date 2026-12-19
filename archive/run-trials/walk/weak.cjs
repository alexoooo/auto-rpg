// Each running stance (a foot's load from 0, while no other bears, frames 720 to the order): its peak asked force up over
// the stance's first 0.15 s; the stances asking under a floor, and which draws fall within 1.2 s after one.
const path = require("path");
const B = "body.mind.layers.motor.balance.";
const floor = 1500;
let n = 0, weak = 0, weakFell = 0, falls = 0, fallsAfterWeak = 0;
const peaks = [];
for (const file of process.argv.slice(2)) {
  const A = require(path.resolve(file));
  for (const [id, t] of Object.entries(A)) {
    const ix = (q) => t.paths.indexOf(q) + 1;
    const R = t.rows;
    const d = R.findIndex((r) => String(r[ix("body.mind.layers.view.down")]) === "true");
    const end = Math.min(d >= 0 ? d : 1e9, 1800, R.length - 20);
    const askY = (j, s) => +((/"force":\{"x":[^,]*,"y":([-0-9.e]+)/.exec(R[j][ix(B + "reading.ends.foot." + s + ".asked")]) ?? [0, 0])[1]);
    const load = (j, s) => +(R[j][ix(B + "reading.ends.foot." + s + ".load")] ?? 0) > 0;
    let lastWeak = -1e9;
    for (let j = 721; j < end; j++) for (const s of ["left", "right"]) {
      if (!load(j, s) || load(j - 1, s) || load(j - 1, s === "left" ? "right" : "left")) continue;
      let peak = 0;
      for (let k = j; k < j + 18; k++) peak = Math.max(peak, askY(k, s), askY(k, s === "left" ? "right" : "left") > 0 ? 0 : 0);
      n++;
      peaks.push(peak);
      if (peak < floor) { weak++; lastWeak = j; if (d >= 0 && d - j < 150 && d - j > 0) weakFell++; }
    }
    if (d >= 0 && d < 1800 + 60) { falls++; if (d - lastWeak < 150) fallsAfterWeak++; }
  }
}
peaks.sort((a, b) => a - b);
console.log("stances", n, "peak ask p1/p5/p50", peaks[Math.floor(n * 0.01)].toFixed(0), peaks[Math.floor(n * 0.05)].toFixed(0), peaks[Math.floor(n * 0.5)].toFixed(0),
  "under", floor, weak, "of them within 1.25 s of a fall", weakFell, "| run falls", falls, "with a weak stance in their last 1.25 s", fallsAfterWeak);
