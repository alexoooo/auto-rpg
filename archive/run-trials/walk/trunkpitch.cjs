// The lower trunk's forward pitch, deg, relative to its pose at frame 100, along the travel; by trial and frame.
const path = require("path");
const B = "body.mind.layers.motor.balance.";
const V = "body.mind.layers.view.segments.lowerTrunk";
const mul = (a, b) => ({ w: a.w*b.w - a.x*b.x - a.y*b.y - a.z*b.z, x: a.w*b.x + a.x*b.w + a.y*b.z - a.z*b.y, y: a.w*b.y - a.x*b.z + a.y*b.w + a.z*b.x, z: a.w*b.z + a.x*b.y - a.y*b.x + a.z*b.w });
const conj = (q) => ({ w: q.w, x: -q.x, y: -q.y, z: -q.z });
const parse = (s) => { const m = s.match(/"rotation":\{"x":([-0-9.e]+),"y":([-0-9.e]+),"z":([-0-9.e]+),"w":(-?)/); const x = +m[1], y = +m[2], z = +m[3];
  const w = Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z)) * (m[4] === "-" ? -1 : 1); return { x, y, z, w }; };
const rot = (q, v) => { const p = mul(mul(q, { w: 0, ...v }), conj(q)); return { x: p.x, y: p.y, z: p.z }; };
module.exports = (t) => {
  const ix = (q) => t.paths.indexOf(q) + 1;
  const R = t.rows;
  const q0 = parse(R[100][ix(V)]);
  const local = rot(conj(q0), { x: 0, y: 1, z: 0 });
  return (j, ux, uz) => {
    const q = parse(R[j][ix(V)]);
    const up = rot(q, local);
    return Math.atan2(up.x * ux + up.z * uz, up.y) * 180 / Math.PI;
  };
};
