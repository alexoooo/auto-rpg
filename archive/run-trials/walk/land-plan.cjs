// At each running swing's first touch: the planned landing (swing.to) and the actual sole against the hip, along the
// velocity, m; the swing's time against its planned (aloft + seconds); by speed band.
const path = require("path"); const all = require(path.resolve(process.argv[2])); const lo = +process.argv[3], hi = +process.argv[4];
const B = "body.mind.layers.motor.balance.", V = "body.mind.layers.view.segments.";
const sum = {}; const add = (k, v) => { (sum[k] ??= []).push(v); };
for (const [id, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const P = (r, q) => { const v = r[ix(q)]; try { return typeof v === "string" && /^[\[{]/.test(v) ? JSON.parse(v) : v; } catch { return v; } };
  let prev = null;
  for (const r of t.rows) { const foot = P(r, B + "step.underway.swing.foot"), phase = P(r, B + "step.underway.phase"), run = P(r, B + "step.running");
    const side = foot === "foot.left" ? "left" : foot === "foot.right" ? "right" : null;
    const touching = side && P(r, B + "reading.ends.foot." + side + ".touching");
    if (prev && run && side && touching && !prev.touching && prev.side === side && prev.phase === "swing") {
      const v = P(r, B + "reading.velocity"), hip = P(r, V + "lowerTrunk.position"), f = P(r, V + "foot." + side)?.position, to = prev.to;
      const sp = Math.hypot(v.x, v.z); if (sp >= lo && sp <= hi && to && f) { const ux = v.x / sp, uz = v.z / sp;
        add("planned from hip", (to[0] - hip.x) * ux + (to[1] - hip.z) * uz); add("actual from hip", (f.x - hip.x) * ux + (f.z - hip.z) * uz);
        add("short of plan", (to[0] - f.x) * ux + (to[1] - f.z) * uz); add("time", prev.time); add("planned time", prev.seconds); add("aloft", prev.aloft ?? 0); } }
    prev = { side, touching, phase, to: P(r, B + "step.underway.swing.to"), time: +P(r, B + "step.underway.time"), seconds: +P(r, B + "step.underway.swing.seconds"), aloft: P(r, B + "step.underway.swing.aloft") }; } }
console.log(`${lo}-${hi} m/s, ${sum.time?.length ?? 0} landings: ` + Object.entries(sum).map(([k, a]) => `${k} ${(a.reduce((x, y) => x + +y, 0) / a.length).toFixed(3)}`).join(", "));
