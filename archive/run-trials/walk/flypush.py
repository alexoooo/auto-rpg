import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
("""      const stop = stopLessSpare(foot.chain[2]!.dofs[0]!.spec, foot.memory.rolled, BALANCE_ANKLE_SPARE);""",
 """      const sprung = underway.phase === "swing" && !underway.flown && fliesOn(underway.swing);
      const stop = stopLessSpare(foot.chain[2]!.dofs[0]!.spec, sprung ? "heel" : foot.memory.rolled, BALANCE_ANKLE_SPARE);"""),
])
