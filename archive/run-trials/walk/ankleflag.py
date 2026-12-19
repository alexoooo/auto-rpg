import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [
("""  /**
   * Whether what a bearing limb's freedoms past their strength cannot hold of its patch's force is reported short (a flying
   * step's stance, `shortfall`): its asker then plans from the force the legs give. Off, a bearing limb's torque past its
   * strength is given at its strength and its patch's force counted given.
   */
  within: boolean;""",
"""  /**
   * Whether a bearing sole's own ankle past its strength is reported short too (`shortfall`). Off, an ankle held past its
   * strength tips its sole onto an edge, which the balance reads (`bearingEnd`), and the ground's force is still given. On
   * only for a flying step's stance, until it is no longer asked an ankle moment past its sole's hold (the run's task).
   */
  ankle: boolean;"""),
("""  // Asked so (a flying step's stance), what a bearing limb's freedoms past their strength cannot hold of its patch's force is
  // reported short: the least change of the force whose torque at each such freedom is its excess (Kaczmarz, one sweep).
  if (ask.within) for (const limb of bearing) {
    const at = patchPlace(limb.work.patch!);""",
"""  // What a bearing limb's freedoms past their strength cannot hold of its patch's force is reported short (`shortfall`), so
  // its asker plans from the force the legs give: the least change of the force whose torque at each such freedom is its
  // excess (Kaczmarz, one sweep). A sole's own ankle only where asked (`WholeBodyAsk.ankle`).
  for (const limb of bearing) {
    const patch = limb.work.patch!;
    const at = patchPlace(patch);
    const ankle = patch.kind === "sole" && !ask.ankle ? patch.ankle : null;"""),
("""      const p = muscles.dynamics.pivot(i);
      const d0 = at.x - p[0];""",
"""      const p = muscles.dynamics.pivot(i);
      if (ankle && hypot(p[0] - ankle.x, p[1] - ankle.y, p[2] - ankle.z) < ANKLE_SAME) continue;
      const d0 = at.x - p[0];"""),
('import { linearWork, solveLinearTo, type LinearWork } from "../core/math/flat.ts";',
 'import { linearWork, solveLinearTo, type LinearWork } from "../core/math/flat.ts";\nimport { hypot } from "../core/math/real.ts";'),
("const FREE_PASSES = 3;\n",
 "const FREE_PASSES = 3;\n/** How near a freedom's pivot is to a bearing sole's ankle (`BearingSole.ankle`) to be that ankle's, m. */\nconst ANKLE_SAME = 0.03;\n"),
])
edit('src/control/balance/balance.ts', [
("""      // And it is told what its bearing limbs' strength cannot give (`WholeBodyAsk.within`); and a flying stride's step holds
      // its heading against the turn a foot's level force, to the side of the centre, gives the body (`WholeBodyAsk.yaw`).
      s.ask.within = running;""",
"""      // And it is told what its bearing sole's ankle cannot give too (`WholeBodyAsk.ankle`); and a flying stride's step holds
      // its heading against the turn a foot's level force, to the side of the centre, gives the body (`WholeBodyAsk.yaw`).
      s.ask.ankle = running;"""),
])
edit('src/control/balance/state.ts', [("      within: false, yaw: 1,", "      ankle: false, yaw: 1,")])
edit('src/control/motor.ts', [("    within: ask.within,\n", "    ankle: ask.ankle,\n")])
