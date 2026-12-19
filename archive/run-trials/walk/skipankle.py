import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [
("""  for (const limb of bearing) {
    const at = patchPlace(limb.work.patch!);""",
"""  for (const limb of bearing) {
    const patch = limb.work.patch!;
    const at = patchPlace(patch);
    const ankle = patch.kind === "sole" ? patch.ankle : null;"""),
("""      const p = muscles.dynamics.pivot(i);
      const d0 = at.x - p[0];""",
"""      const p = muscles.dynamics.pivot(i);
      if (ankle && hypot(p[0] - ankle.x, p[1] - ankle.y, p[2] - ankle.z) < ANKLE_SAME) continue;
      const d0 = at.x - p[0];"""),
])
edit('src/control/solve.ts', [
('import { linearWork, solveLinearTo, type LinearWork } from "../core/math/flat.ts";',
 'import { linearWork, solveLinearTo, type LinearWork } from "../core/math/flat.ts";\nimport { hypot } from "../core/math/real.ts";'),
("const FREE_PASSES = 3;\n",
 "const FREE_PASSES = 3;\n/**\n * How near a freedom's pivot is to a bearing sole's ankle (`BearingSole.ankle`) to be that ankle's, m: held past its strength, it\n * tips the sole onto an edge, which the balance reads (`bearingEnd`); the ground's force is still given.\n */\nconst ANKLE_SAME = 0.03;\n"),
])
