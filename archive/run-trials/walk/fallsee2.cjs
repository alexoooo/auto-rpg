// One trial from T0 (s) on, every 0.05 s: speed, centre height, vy, trunk pitch (deg, forward +), each foot: load (#), ahead of
// the centre, height (^), knee bend; running.
const B = "body.mind.layers.motor.balance."; const V = "body.mind.layers.view.";
const [file, name, from, to] = process.argv.slice(2); const all = require(require("path").resolve(file)); const t = all[Object.keys(all).find((k) => k.startsWith(name))];
const ix = (q) => t.paths.indexOf(q) + 1; const P = (r, q) => { const i = ix(q); if (!i) return null; let v = r[i]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) v = JSON.parse(v); return v; };
const yA = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
let stop = null; for (let i = 1; i < t.rows.length; i++) if (P(t.rows[i - 1], "script.orders.move") && !P(t.rows[i], "script.orders.move") && t.rows[i][0] > 3) { stop = t.rows[i][0]; break; }
console.log("stop order at", stop); let last = -1;
for (const r of t.rows) { const tt = r[0] - stop; if (tt < +from || tt > +to || r[0] < last + 0.05) continue; last = r[0];
  const c = P(r, B + "reading.centre"), v = P(r, B + "reading.velocity"); const s = Math.hypot(v.x, v.z); const hx = v.x / s, hz = v.z / s;
  const a = yA(P(r, V + "segments.lowerTrunk").rotation); const pitch = (Math.atan2(-(a[0] * hx + a[2] * hz), -a[1]) * 57.3 + 6.6).toFixed(0);
  const ft = ["left", "right"].map((sd) => { const l = P(r, B + "reading.ends.foot." + sd + ".load") ?? 0; const f = P(r, B + "reading.ends.foot." + sd + ".middle");
    const th = P(r, V + "segments.thigh." + sd + ".rotation"), sh = P(r, V + "segments.shank." + sd + ".rotation"); const p = yA(th), q = yA(sh);
    const knee = Math.acos(Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]))) * 57.3;
    return (l > 0.33 ? "#" : ".") + ((f.x - c.x) * hx + (f.z - c.z) * hz).toFixed(2) + "^" + f.y.toFixed(2) + "k" + knee.toFixed(0); }).join(" ");
  console.log(`+${tt.toFixed(2)} v ${s.toFixed(2)} y ${c.y.toFixed(2)} vy ${v.y.toFixed(2)} trunk ${pitch} L ${ft} R ${P(r, B + "step.running") ? "run" : "walk"}`); }
