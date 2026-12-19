import io, sys
spine = sys.argv[1]; arms = sys.argv[2] == "1"; gain = sys.argv[3] if len(sys.argv) > 3 else "0.6842"
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
armsCode = """
      const swung = swing(view, legs.heading);
      Object.assign(pose, swung, { "elbow.left flexion": 1.55, "elbow.right flexion": 1.55, "shoulder.left abduction": 0.1, "shoulder.right abduction": 0.1 });""" if arms else ""
edit('src/skills/locomotion/run/run/run.ts', [
('import { legOf } from "../../shared/leg.ts";', 'import { legOf } from "../../shared/leg.ts";\nimport { armSwing } from "../../shared/arm-swing.ts";'),
("""  const legs = locomotion(feet, pacedBy, { builtFooting: standingFooting(body.built),""",
"""  const swing = armSwing(body.built.spec, GAINX);
  const legs = locomotion(feet, pacedBy, { builtFooting: standingFooting(body.built),""".replace("GAINX", gain)),
("""        if (from === null) return resting(legs.goal(view, { ...goal, walk: walkable(asked), face: way }, dt));""",
"""        if (from === null) {
          const d = resting(legs.goal(view, { ...goal, walk: walkable(asked), face: way }, dt));
          if (!(walks && stride.flies && asked && !memory.stopping) || d.kind !== "balance") return d;
          const pose: Record<string, number> = { "lumbar flexion": %s, "thoracic flexion": %s };%s
          return { ...d, posture: { ...(d.posture ?? {}), ...pose } };
        }""" % (spine, spine, armsCode)),
])
