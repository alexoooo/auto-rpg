// Reads an all-row trace: step, flown, pitch forward, speed, vy, centre height, the swing target and each foot off the centre, each leg's hip/knee and activations.
const t = require(require("path").resolve(process.argv[2]))[process.argv[3]];
const [from, until] = [+process.argv[4], +process.argv[5]];
const ix = p => t.paths.indexOf(p) + 1;
const P = (r, p) => { const v = r[ix(p)]; if (typeof v !== "string") return v; try { return JSON.parse(v); } catch { return v; } };
const B = "body.mind.layers.motor.balance", V = "body.mind.layers.view", M = "body.muscles";
const down = q => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
const deg = x => (x * 57.3).toFixed(0);
let next = 0;
for (const r of t.rows) {
  if (r[0] < from || r[0] > until || r[0] < next) continue; next = r[0] + 0.033;
  const v = P(r, B + ".reading.velocity"), c = P(r, B + ".reading.centre"); const sp = Math.hypot(v.x, v.z), d = [v.x / sp, v.z / sp];
  const u = down(P(r, V + ".segments.lowerTrunk.rotation")); const pitch = -Math.atan2(-(u[0] * d[0] + u[2] * d[1]), -u[1]) * 57.3;
  const al = (x, z) => ((x - c.x) * d[0] + (z - c.z) * d[1]).toFixed(2);
  const f = s => { const p = P(r, V + ".segments.foot." + s + ".position"); return al(p.x, p.z) + "/" + p.y.toFixed(2); };
  const to = P(r, B + ".step.underway.swing.to");
  const leg = (s, ch) => deg(P(r, V + ".angles.hip." + s + " flexion")) + "/" + deg(P(r, V + ".angles.knee." + s + " flexion")) + " a" + ch.map(i => (+P(r, M + ".activation." + i)).toFixed(1)).join("/");
  console.log(r[0].toFixed(3), String(P(r, B + ".step.underway.swing.foot") ?? "").slice(5, 6) || "-", (r[ix(B + ".step.underway.phase")] ?? "").slice(0, 2), r[ix(B + ".step.running")] ? "R" : " ",
    P(r, B + ".step.underway.flown") ? "F" : " ", "p", pitch.toFixed(0).padStart(4), "v", sp.toFixed(2), "vy", v.y.toFixed(2).padStart(5), "y", c.y.toFixed(2),
    "to", to ? al(to[0], to[1]) : "  -  ", "L", f("left"), "R", f("right"), "| L", leg("left", [16, 19, 20]), "R", leg("right", [29, 32, 33]));
}
