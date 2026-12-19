import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [
 ("  for (const limb of limbs) if (bearsNow(limb)) {\n    bearing[count++] = limb;\n",
  "  for (const limb of limbs) if (bearsNow(limb) && limb.work.patch) {\n    bearing[count++] = limb;\n"),
 ("    const share = bearsNow(limb) ? b.shares[b.bearing.indexOf(limb)]! : null;\n",
  "    const share = b.bearing.includes(limb) ? b.shares[b.bearing.indexOf(limb)]! : null;\n"),
 ("  if (bearsNow(limb)) {\n    TASK6[0]", "  if (bearsNow(limb) && work.patch) {\n    TASK6[0]"),
])
edit('src/control/balance/carry.ts', [
 ("  work.patch = task.bearing ? bearingSole(foot, 1 - SOLE_MARGIN) : null;\n",
  "  work.patch = task.bearing && soleOnGround(s, foot) ? bearingSole(foot, 1 - SOLE_MARGIN) : null;\n"),
 ('import { sideOf } from "./swing.ts";\n', 'import { sideOf } from "./swing.ts";\nimport { soleOnGround } from "./sense.ts";\n'),
])
