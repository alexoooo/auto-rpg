import io, sys
gain = sys.argv[1] if len(sys.argv) > 1 else "0.6842"
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
p='src/skills/locomotion/run/run/run.ts'
edit(p, [
('import { locomotion } from "../../shared/locomotion.ts";\n', 'import { locomotion } from "../../shared/locomotion.ts";\nimport { armSwing } from "../../shared/arm-swing.ts";\n'),
("""  const resting = (drive: LegsDrive): LegsDrive => memory.stopping && drive.kind === "balance" ? { ...drive, posture: RUN_REST } : drive;""",
"""  const swingArms = armSwing(body.built.spec, %s);
  const resting = (drive: LegsDrive, view?: BodyView, asked?: readonly [number, number] | null): LegsDrive => {
    if (view && asked && walks && stride.flies && asked[0] > settings.run && drive.kind === "balance") {
      const swung = swingArms(view, legs.heading);
      return { ...drive, posture: { ...swung, "elbow.left flexion": 1.55, "elbow.right flexion": 1.55,
        "shoulder.left abduction": 0, "shoulder.right abduction": 0 } };
    }
    return memory.stopping && drive.kind === "balance" ? { ...drive, posture: RUN_REST } : drive;
  };""" % gain),
("return resting(legs.goal(view, { ...goal, walk: walkable(asked), face: way }, dt));", "return resting(legs.goal(view, { ...goal, walk: walkable(asked), face: way }, dt), view, asked);"),
])
