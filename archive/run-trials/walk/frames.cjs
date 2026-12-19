// node frames.cjs <trace> <trial prefix> <from s> <to s> [every]
const [,, file, pre, lo, hi, ev] = process.argv; const all = require(require("path").resolve(file));
const B = "body.mind.layers.motor.balance."; const V = "body.mind.layers.view.segments.";
const P = (r, ix, q) => { const k = ix(q); if (k === 0) return undefined; let v = r[k]; if (typeof v === "string" && v[0] === "{") { try { v = JSON.parse(v); } catch { const m = v.match(/"position":(\{[^}]*\})/); v = { position: JSON.parse(m[1]) }; } } return v; };
for (const [id, t] of Object.entries(all)) { if (!id.startsWith(pre)) continue; const ix = (q) => t.paths.indexOf(q) + 1;
  for (let i = 0; i < t.rows.length; i += +(ev || 2)) { const r = t.rows[i]; if (r[0] < +lo || r[0] > +hi) continue;
    const k = [P(r, ix, B + "step.running") === false ? "w" : "R", P(r, ix, B + "step.underway.launched") ? "L" : "-", P(r, ix, B + "step.underway.flown") ? "F" : "-",
      P(r, ix, B + "reading.ends.foot.left.touching") ? "l" : ".", P(r, ix, B + "reading.ends.foot.right.touching") ? "r" : "."].join("");
    const c = P(r, ix, B + "reading.centre"), v = P(r, ix, B + "reading.velocity"), sp = Math.hypot(v.x, v.z) || 1, L = P(r, ix, B + "reading.momentum");
    const ft = (sd) => { const f = P(r, ix, B + "reading.ends.foot." + sd + ".middle"); return f ? (((f.x - c.x) * v.x + (f.z - c.z) * v.z) / sp).toFixed(2) : "?"; };
    const hd = P(r, ix, V + "head"), hp = P(r, ix, V + "lowerTrunk"); const lean = hd && hp ? (((hd.position.x - hp.position.x) * v.x + (hd.position.z - hp.position.z) * v.z) / sp).toFixed(2) : "?";
    const pa = P(r, ix, B + "plan.at"); const ph = P(r, ix, B + "step.underway.phase");
    console.log(r[0].toFixed(3), k, ph ?? "", "y", c.y.toFixed(3), "vy", v.y.toFixed(2), "v", sp.toFixed(2), "| L", ft("left"), "R", ft("right"), "| head", lean,
      "| pitchL", L ? ((L.x * v.z - L.z * v.x) / sp).toFixed(1) : "?", "| plan y", pa ? pa.y.toFixed(3) : "?"); } }
