// In flight (neither sole touching, speed in band): the mean hip flexion rate (deg/s, + flexing forward) of the leg that
// left last (trailing) and the other (landing next), and their angles, early and late in the flight.
const path = require("path"); const all = require(path.resolve(process.argv[2])); const lo = +process.argv[3], hi = +process.argv[4];
const B = "body.mind.layers.motor.balance.reading.", A = "body.mind.layers.view.angles.";
const acc = { trail: [0, 0], land: [0, 0], trailA: [0, 0], landA: [0, 0] }; let flights = 0;
for (const [id, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const P = (r, q) => { const v = r[ix(q)]; try { return typeof v === "string" && /^[\[{]/.test(v) ? JSON.parse(v) : v; } catch { return v; } };
  let last = null, prev = null, inFlight = false;
  for (const r of t.rows) { const v = P(r, B + "velocity"); if (!v) continue; const sp = Math.hypot(v.x, v.z);
    const L = P(r, B + "ends.foot.left.touching"), R = P(r, B + "ends.foot.right.touching");
    const h = { left: +P(r, A + "hip.left flexion"), right: +P(r, A + "hip.right flexion") };
    if (L || R) { last = L && !R ? "left" : R && !L ? "right" : last; inFlight = false; prev = null; continue; }
    if (!last || sp < lo || sp > hi) { prev = null; continue; }
    if (!inFlight) { inFlight = true; flights++; }
    const other = last === "left" ? "right" : "left";
    if (prev && r[0] - prev.t < 0.03) { const dt = r[0] - prev.t;
      acc.trail[0] += (h[last] - prev.h[last]) / dt; acc.trail[1]++; acc.land[0] += (h[other] - prev.h[other]) / dt; acc.land[1]++; }
    acc.trailA[0] += h[last]; acc.trailA[1]++; acc.landA[0] += h[other]; acc.landA[1]++;
    prev = { t: r[0], h }; } }
const k = 180 / Math.PI; const m = (a) => (a[0] / a[1] * k).toFixed(0);
console.log(`${lo}-${hi} m/s, ${flights} flights: trailing hip rate ${m(acc.trail)} deg/s at ${m(acc.trailA)} deg; landing hip rate ${m(acc.land)} deg/s at ${m(acc.landA)} deg`);
