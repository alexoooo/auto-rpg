// Calm dash trials, steady run 6..14 s, draw 0 of each of main's five traced sets: body-frame means against heading.
const fs = require("fs");
const P = "body.mind.layers.motor.balance.", V = "body.mind.layers.view.";
const cond = {};
for (const l of fs.readFileSync(".tmp/walk/dash-conditions.txt", "utf8").trim().split("\n")) {
  const w = l.split(/\s+/);
  cond[w[0]] = { air: w[4], h: +w[6] };
}
const acc = {};
for (let K = 0; K < 5; K++) {
  const A = require(require("path").resolve(`.tmp/walk/r5-main-${K}.json`));
  for (const [id, t] of Object.entries(A)) {
    const c = cond[id];
    const ix = (q) => t.paths.indexOf(q) + 1;
    const iV = ix(P + "reading.velocity"), iT = ix(V + "segments.lowerTrunk"), iC = ix(P + "reading.centre");
    const iL = ix(P + "reading.ends.foot.left.middle"), iR = ix(P + "reading.ends.foot.right.middle");
    const iLl = ix(P + "reading.ends.foot.left.load"), iRl = ix(P + "reading.ends.foot.right.load");
    const fx = Math.sin(c.h * Math.PI / 180), fz = Math.cos(c.h * Math.PI / 180); // heading: 0 toward +z, growing right
    const rx = fz, rz = -fx; // right of the heading, if growing toward +x is right
    let n = 0, s = { lat: 0, fwd: 0, pitch: 0, roll: 0, yaw: 0, footLat: 0, leftLoad: 0 };
    for (const r of t.rows) {
      if (r[0] < 6 || r[0] > 14) continue;
      const v = JSON.parse(r[iV]);
      const m = /"rotation":\{"x":([-\d.e]+),"y":([-\d.e]+),"z":([-\d.e]+),"w":([-\d.e]+)/.exec(r[iT]);
      if (!m) continue;
      const q = { x: +m[1], y: +m[2], z: +m[3], w: +m[4] };
      // the trunk's up axis (local y) in world
      const ux = 2 * (q.x * q.y - q.w * q.z), uy = 1 - 2 * (q.x * q.x + q.z * q.z), uz = 2 * (q.y * q.z + q.w * q.x);
      // the trunk's forward (local z) in world
      const zx = 2 * (q.x * q.z + q.w * q.y), zz = 1 - 2 * (q.x * q.x + q.y * q.y);
      s.lat += v.x * rx + v.z * rz;
      s.fwd += v.x * fx + v.z * fz;
      s.pitch += Math.atan2(ux * fx + uz * fz, uy) * 180 / Math.PI;
      s.roll += Math.atan2(ux * rx + uz * rz, uy) * 180 / Math.PI;
      s.yaw += Math.atan2(zx * rx + zz * rz, zx * fx + zz * fz) * 180 / Math.PI;
            const lo = (+r[iLl] || 0), ro = (+r[iRl] || 0);
      s.leftLoad += lo / Math.max(lo + ro, 1e-9);
      n++;
    }
    for (const k in s) s[k] /= n;
    (acc[id] ??= []).push(s);
  }
}
const rows = Object.entries(acc).map(([id, ss]) => {
  const m = {};
  for (const k in ss[0]) m[k] = ss.reduce((a, b) => a + b[k], 0) / ss.length;
  return { id, ...cond[id], ...m };
});
rows.sort((a, b) => a.h - b.h);
for (const r of rows) console.log(r.id, r.air.padEnd(5), r.h.toFixed(1).padStart(6), "lat", r.lat.toFixed(3), "fwd", r.fwd.toFixed(2),
  "pitch", r.pitch.toFixed(2), "roll", r.roll.toFixed(2), "yaw", r.yaw.toFixed(1), "leftLoad", r.leftLoad.toFixed(3));
