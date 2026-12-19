// A traced trial's frames before its fall: loads, height, vertical speed, each foot's asked force up, and the bearing knee's and
// ankle's torque over strength (node stance.cjs <trace> <trial prefix> <from s before down> <to s before down> [every]).
const path = require("path");
const [file, pre, from, to, every = 2] = process.argv.slice(2);
const A = require(path.resolve(file));
const t = Object.entries(A).find(([k]) => k.startsWith(pre))[1];
const B = "body.mind.layers.motor.balance.";
const ix = (q) => t.paths.indexOf(q) + 1;
const R = t.rows;
const d = R.findIndex((r) => String(r[ix("body.mind.layers.view.down")]) === "true");
const end = d >= 0 ? d : 1800;
for (let j = end - Math.round(from * 120); j <= end - Math.round(to * 120); j += +every) {
  const c = JSON.parse(R[j][ix(B + "reading.centre")]);
  const v = JSON.parse(R[j][ix(B + "reading.velocity")]);
  const ask = (s) => (+(/"force":\{"x":[^,]*,"y":([-0-9.e]+)/.exec(R[j][ix(B + "reading.ends.foot." + s + ".asked")]) ?? [0, 0])[1]).toFixed(0);
  const load = (s) => (+(R[j][ix(B + "reading.ends.foot." + s + ".load")] ?? 0)).toFixed(0);
  const tq = String(R[j][ix(B + "plan.torques")] ?? "").split("|").filter((p) => /knee|ankle.*dorsi|hip.*flexion/.test(p))
    .map((p) => { const q = p.split(":"); return q[0].replace(/ (flexion|dorsiflexion)/, "").replace("left", "L").replace("right", "R") + " " + q[1] + " " + q[2] + "/" + q[5]; }).join(" ");
  console.log(((j - end) / 120).toFixed(3), "y", c.y.toFixed(3), "vy", v.y.toFixed(2), "v", Math.hypot(v.x, v.z).toFixed(2), "load L/R", load("left") + "/" + load("right"),
    "ask L/R", ask("left") + "/" + ask("right"), R[j][ix(B + "step.underway.phase")], tq);
}
