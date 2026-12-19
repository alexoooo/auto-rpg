import io
p='src/control/solve.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="  if (bearsNow(limb)) {\n    TASK6[0]"
assert s.count(a)==1
s=s.replace(a,"  if (bearsNow(limb) && ahead.every((a) => Number.isNaN(a))) {\n    TASK6[0]")
a="  for (const limb of limbs) if (bearsNow(limb)) {\n    bearing[count++] = limb;\n    for (const i of limb.memory.channels) HELD_DAMP[6 + i] = HELD_DAMPING;\n"
assert s.count(a)==1
s=s.replace(a,"  for (const limb of limbs) if (bearsNow(limb)) {\n    bearing[count++] = limb;\n    if (limb.work.ahead.every((a) => Number.isNaN(a))) for (const i of limb.memory.channels) HELD_DAMP[6 + i] = HELD_DAMPING;\n")
io.open(p,'w',encoding='utf8',newline='').write(s)
