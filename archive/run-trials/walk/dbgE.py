import io
# Debug: the body's mechanical energy (reading.energy): the centre's kinetic, each leg's and the rest's about the centre (their
# segments' motion relative to the centre and their own spin), and the centre's potential over the ground, J.
p='src/control/balance/sense.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="  angularMomentumToRef(segments, reading.centre, reading.velocity, reading.momentum, p, v, turn, target);\n"
assert s.count(a)==1
s=s.replace(a,a+"""  { const parts = [0, 0, 0]; const vc = reading.velocity; const lv = new Vector3(); const av = new Vector3(); const q = new Quaternion(); const lo = new Vector3();
    for (const g of segments) { const n = g.spec.name; const k = /^(thigh|shank|foot|toe|heel|sole).*\\.left$/.test(n) ? 0 : /^(thigh|shank|foot|toe|heel|sole).*\\.right$/.test(n) ? 1 : 2;
      const { mass: m, tensor: T } = g.rigid; g.body.linearVelocityToRef(lv); lv.subtractInPlace(vc); g.body.angularVelocityToRef(av);
      Quaternion.InverseToRef(g.pose.rotation, q); av.applyRotationQuaternionToRef(q, lo); const { x, y, z } = lo;
      parts[k] += 0.5 * m * lv.lengthSquared() + 0.5 * (x * (T[0] * x + T[3] * y + T[4] * z) + y * (T[3] * x + T[1] * y + T[5] * z) + z * (T[4] * x + T[5] * y + T[2] * z)); }
    (reading as unknown as { energy?: string }).energy = [0.5 * mass * vc.lengthSquared(), ...parts, mass * 9.81 * reading.centre.y].map((e) => e.toFixed(3)).join(","); }
""")
s = "import { Quaternion, Vector3 } from \"../../core/math/vector.ts\";\n" + s
if False:
    s = 'import { Quaternion } from "../../core/math/vector.ts";\n' + s
io.open(p,'w',encoding='utf8',newline='').write(s)
