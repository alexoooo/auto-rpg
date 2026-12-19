// Reads a pitch trace compactly: phase, swing foot, flown, trunk pitch forward (deg), speed, vy, centre height, each foot along/height off the centre.
const t = require(require("path").resolve(process.argv[2]))[process.argv[3] ?? "7795aecf"];
const [from, to] = [+(process.argv[4] ?? 4.8), +(process.argv[5] ?? 5.6)];
const ix = p => t.paths.indexOf(p) + 1;
const P = (r, p) => { const v = r[ix(p)]; if (typeof v !== "string") return v; try { return JSON.parse(v); } catch { return v; } };
const B = "body.mind.layers.motor.balance", V = "body.mind.layers.view";
const down = q => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
let next = 0;
for (const r of t.rows) {
  if (r[0] < from || r[0] > to || r[0] < next) continue; next = r[0] + 0.033;
  const v = P(r, B + ".reading.velocity"), c = P(r, B + ".reading.centre"); const sp = Math.hypot(v.x, v.z), d = [v.x / sp, v.z / sp];
  const u = down(P(r, V + ".segments.lowerTrunk.rotation"));
  const pitch = -Math.atan2(-(u[0] * d[0] + u[2] * d[1]), -u[1]) * 57.3;
  const f = s => { const p = P(r, V + ".segments.foot." + s + ".position"); return ((p.x - c.x) * d[0] + (p.z - c.z) * d[1]).toFixed(2) + "/" + p.y.toFixed(2); };
  console.log(r[0].toFixed(3), (r[ix(B + ".step.underway.phase")] ?? "") + " " + String(P(r, B + ".step.underway.swing.foot") ?? "").slice(5), P(r, B + ".step.underway.flown") ? "FLOWN" : "     ",
    "pitch", pitch.toFixed(0).padStart(4), "v", sp.toFixed(2), "vy", v.y.toFixed(2).padStart(5), "c.y", c.y.toFixed(2), "L", f("left"), "R", f("right"));
}
