import io, sys
gain = sys.argv[1]; acc = sys.argv[2] == "1"; elbow = sys.argv[3] if len(sys.argv) > 3 else "1.55"
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/skills/framework/locomotion-part.ts', [
('import type { MusclePush } from "../../control/motor.ts";', 'import type { FreedomPath, MusclePush } from "../../control/motor.ts";'),
('  | { readonly kind: "balance"; readonly goal: BalanceGoal | null; readonly posture?: Pose }',
 '  | { readonly kind: "balance"; readonly goal: BalanceGoal | null; readonly posture?: Pose; readonly paths?: Readonly<Record<string, FreedomPath>> }'),
])
edit('src/skills/framework/arbiter.ts', [
("""        if (drive.posture) layPosture(drive.posture, draft);
""", """        if (drive.posture) layPosture(drive.posture, draft);
        if (drive.paths) {
          for (const channel in drive.paths) {
            const slot = resources.channel.get(channel);
            if (slot !== undefined && available(slot)) {
              draft.paths[channel] = drive.paths[channel]!;
              owned(slot, LOCOMOTION);
            }
          }
        }
"""),
])
edit('src/skills/locomotion/run/run/run.ts', [
("""        if (from === null) return resting(legs.goal(view, { ...goal, walk: walkable(asked), face: way }, dt));""",
"""        if (from === null) {
          const d = resting(legs.goal(view, { ...goal, walk: walkable(asked), face: way }, dt));
          const swingOn = walks === true && stride.flies === true && asked !== null && !memory.stopping && d.kind === "balance";
          const a = GAIN * ((view.angles["hip.left flexion"] ?? 0) - (view.angles["hip.right flexion"] ?? 0)) / 2;
          const rate = Number.isNaN(armMem.a) ? 0 : (a - armMem.a) / dt;
          const accel = Number.isNaN(armMem.rate) ? 0 : (rate - armMem.rate) / dt;
          armMem.a = swingOn ? a : NaN;
          armMem.rate = swingOn ? rate : NaN;
          if (!swingOn || d.kind !== "balance") return d;
          const ac = ACC ? accel : 0;
          return { ...d,
            posture: { ...(d.posture ?? {}), "elbow.left flexion": ELB, "elbow.right flexion": ELB, "shoulder.left abduction": 0.1, "shoulder.right abduction": 0.1 },
            paths: { "shoulder.left flexion": { angle: -a, rate: -rate, acceleration: -ac }, "shoulder.right flexion": { angle: a, rate, acceleration: ac } } };
        }""".replace("GAIN", gain).replace("ACC", "true" if acc else "false").replace("ELB", elbow)),
("""  const memory: RunMemory = {""", """  const armMem = { a: NaN, rate: NaN };
  const memory: RunMemory = {"""),
])
