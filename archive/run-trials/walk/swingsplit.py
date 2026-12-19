import io, sys
level, rest = sys.argv[1], sys.argv[2]
p='src/control/solve.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="bearsNow(limb) ? WEIGHT.foot : 0.1)"
assert s.count(a)==1
s=s.replace(a,"bearsNow(limb) ? WEIGHT.foot : swingWeight(work.rows, r, %s, %s))" % (level, rest))
a="/** Whether a kept row (`keepRows`) is of the spin's rows alone: the first three of the six. */"
assert s.count(a)==1
s=s.replace(a,"""/** A swinging limb's row's weight: `level` for a row with a level part of its point's motion, `rest` for its rise and spin. */
function swingWeight(kept: readonly Row[] | null | undefined, r: number, level: number, rest: number): number {
  if (!kept) return r === 3 || r === 5 ? level : rest;
  for (const [k] of kept[r]!) if (k === 3 || k === 5) return level;
  return rest;
}

""" + a)
io.open(p,'w',encoding='utf8',newline='').write(s)
