// Reads a pitch trace: phase, flown, lean, the trunk's and right thigh's tilt along the travel (deg), right hip and knee.
const t = require(require("path").resolve(process.argv[2]))["7795aecf"];
const ix = p => t.paths.indexOf(p) + 1;
const P = (r, p) => { const v = r[ix(p)]; if (typeof v !== "string") return v; try { return JSON.parse(v); } catch { return v; } };
const B = "body.mind.layers.motor.balance", V = "body.mind.layers.view";
const up = q => { const [x, y, z, w] = Array.isArray(q) ? q : [q.x ?? q._x, q.y ?? q._y, q.z ?? q._z, q.w ?? q._w]; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
console.log("sample", JSON.stringify(t.rows[600][ix(V + ".segments.lowerTrunk.rotation")]));
let next = 0;
for (const r of t.rows) {
  if (r[0] < 4.8 || r[0] > 5.5 || r[0] < next) continue; next = r[0] + 0.033;
  const v = P(r, B + ".reading.velocity"); const sp = Math.hypot(v.x, v.z), d = [v.x / sp, v.z / sp];
  const tilt = q => { if (!q) return "-"; const u = up(q); return (Math.atan2(u[0] * d[0] + u[2] * d[1], u[1]) * 57.3).toFixed(0); };
  console.log(r[0].toFixed(3), r[ix(B + ".step.underway.phase")], String(P(r, B + ".step.underway.swing.foot") ?? "").slice(5), "flown", P(r, B + ".step.underway.flown"),
    "lean", P(r, B + ".step.underway.swing.lean"), "| trunk lower/upper", tilt(P(r, V + ".segments.lowerTrunk.rotation")), tilt(P(r, V + ".segments.upperTrunk.rotation")),
    "R thigh", tilt(P(r, V + ".segments.thigh.right.rotation")), "| R hip", (P(r, V + ".angles.hip.right flexion") * 57.3).toFixed(0), "knee", (P(r, V + ".angles.knee.right flexion") * 57.3).toFixed(0));
}
