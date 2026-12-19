// Running bearing stances (the swing's other foot touching, not flown) in band, by tenths from touchdown to the flight:
// plan height and rise against the body's, the vertical shortfall (N), the bearing knee and ankle (deg) and its hip, knee
// and ankle activations.
const path = require("path"); const all = require(path.resolve(process.argv[2])); const lo = +process.argv[3], hi = +process.argv[4];
const B = "body.mind.layers.motor.balance.", A = "body.mind.layers.view.angles."; const CH = { left: [16, 19, 20], right: [29, 32, 33] };
const K = ["planY", "bodyY", "planVy", "bodyVy", "shortUp", "knee", "ankle", "actHip", "actKnee", "actAnkle", "launched"];
const bins = Array.from({ length: 10 }, () => ({ n: 0, s: Object.fromEntries(K.map((k) => [k, 0])) })); let stances = 0;
for (const [id, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const P = (r, q) => { const v = r[ix(q)]; try { return typeof v === "string" && /^[\[{]/.test(v) ? JSON.parse(v) : v; } catch { return v; } };
  let cur = null, curFoot = null;
  const flush = () => { if (cur && cur.length >= 6) { const sp = cur.reduce((x, f) => x + f.sp, 0) / cur.length; if (sp >= lo && sp <= hi) { stances++;
    cur.forEach((f, j) => { const b = bins[Math.min(9, Math.floor(10 * j / cur.length))]; b.n++; for (const k of K) b.s[k] += f[k]; }); } } cur = null; };
  for (const r of t.rows) { const run = P(r, B + "step.running"), foot = P(r, B + "step.underway.swing.foot"), flown = P(r, B + "step.underway.flown");
    const side = foot === "foot.left" ? "right" : foot === "foot.right" ? "left" : null;
    if (!run || !side || flown || !P(r, B + "reading.ends.foot." + side + ".touching")) { flush(); continue; }
    if (foot !== curFoot) { flush(); curFoot = foot; }
    const pa = P(r, B + "plan.at"), pv = P(r, B + "plan.velocity"), c = P(r, B + "reading.centre"), v = P(r, B + "reading.velocity"), sf = P(r, B + "reading.shortfall");
    if (!pa || !c) continue; cur ??= [];
    cur.push({ sp: Math.hypot(v.x, v.z), planY: pa.y, bodyY: c.y, planVy: pv.y, bodyVy: v.y, shortUp: sf?.force?.y ?? 0, knee: +P(r, A + "knee." + side + " flexion") * 57.3,
      ankle: +P(r, A + "ankle." + side + " dorsiflexion") * 57.3, actHip: +P(r, "body.muscles.activation." + CH[side][0]), actKnee: +P(r, "body.muscles.activation." + CH[side][1]),
      actAnkle: +P(r, "body.muscles.activation." + CH[side][2]), launched: P(r, B + "step.underway.launched") ? 1 : 0 }); }
  flush(); }
console.log(`${lo}-${hi} m/s: ${stances} bearing stances, by tenths from touchdown`); console.log("tenth " + K.map((k) => k.padStart(9)).join(""));
bins.forEach((b, i) => console.log(String(i).padStart(5) + " " + K.map((k) => (b.s[k] / b.n).toFixed(k === "shortUp" || k === "knee" || k === "ankle" ? 0 : 2).padStart(9)).join("")));
