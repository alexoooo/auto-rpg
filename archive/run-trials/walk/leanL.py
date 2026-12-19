import io, sys
k = sys.argv[1] if len(sys.argv) > 1 else "0.035"
T = sys.argv[2] if len(sys.argv) > 2 else "0.3"
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/balance.ts', [
('import { Vector3 } from "../../core/math/vector.ts";', 'import { Quaternion, Vector3 } from "../../core/math/vector.ts";\nimport { centreOfToRef } from "../../core/bodies/read-motion.ts";'),
("""        const { on, force: f, at } = s.state.plan.push;
        if (on) {""",
"""        const { on, force: f, at } = s.state.plan.push;
        // The whole body's pitch inertia about its centre, kg m^2, and the pelvis's lean forward, rad.
        let inertia = 0;
        const e = pitch.axis;
        const off = new Vector3();
        const local = new Vector3();
        for (const part of s.parts().segments) {
          centreOfToRef(part, off).subtractInPlace(centre);
          const along = Vector3.Dot(off, e);
          inertia += part.rigid.mass * (off.lengthSquared() - along * along);
          e.applyRotationQuaternionToRef(Quaternion.Inverse(part.pose.rotation), local);
          const T = part.rigid.tensor;
          const { x, y, z } = local;
          inertia += x * (T[0]! * x + T[3]! * y + T[4]! * z) + y * (T[3]! * x + T[1]! * y + T[5]! * z) + z * (T[4]! * x + T[5]! * y + T[2]! * z);
        }
        const up = new Vector3(0, 1, 0).applyRotationQuaternionToRef(s.pelvis.pose.rotation.multiply(Quaternion.Inverse(s.pelvis.rest)), new Vector3());
        const lean = Math.atan2((up.x * v.x + up.z * v.z) / speed, up.y);
        const carries = L.x * e.x + L.z * e.z;
        const wanted = Math.min(RUN_MOMENTUM.rate * (speed - RUN_MOMENTUM.from), RUN_MOMENTUM.most) + inertia * (%s * speed - lean) / %s;
        (s.state.plan as unknown as { lean?: string }).lean = `${lean.toFixed(3)}|${inertia.toFixed(1)}|${carries.toFixed(2)}|${wanted.toFixed(2)}`;
        if (on) {""" % (k, T)),
("""          pitch.moment = Vector3.Dot(Vector3.CrossToRef(arm, f, arm), pitch.axis);
        } else {""",
"""          pitch.moment = Vector3.Dot(Vector3.CrossToRef(arm, f, arm), pitch.axis) + (wanted - carries) / RUN_MOMENTUM.seconds;
        } else {"""),
])
