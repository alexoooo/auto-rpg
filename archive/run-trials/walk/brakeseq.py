import io, sys
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/swing.ts', [
('import { sin, cos } from "../../core/math/real.ts";', 'import { sin, cos, atan2 } from "../../core/math/real.ts";\nimport { turnOfToRef } from "../../core/bodies/read-motion.ts";\nimport { gravityOf } from "./state.ts";'),
("""    const ahead = Math.min(Math.max(speed * RUN_SPRING.seconds / 2 - RAIBERT.gain * (goes - speed), 0), 0.5 * reach);""",
 """    const g = gravityOf(body);
    const brake = Math.max(speed - goes, 0) / swing.seconds;
    const askedLean = -atan2(brake, g);
    const up = new Vector3(0, 1, 0).applyRotationQuaternionToRef(turnOfToRef(body.pelvis, new Quaternion()), new Vector3());
    const leaned = atan2(up.x * hx + up.z * hz, up.y);
    const set = askedLean < 0 ? Math.min(Math.max(leaned / askedLean, 0), 1) : 0;
    const past = goes < speed ? set * brake * reach / g : -RAIBERT.gain * (goes - speed);
    const ahead = Math.min(Math.max(speed * RUN_SPRING.seconds / 2 + past, 0), 0.5 * reach);"""),
])
