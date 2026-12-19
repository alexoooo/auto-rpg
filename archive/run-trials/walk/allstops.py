import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [
("    while (holdStops(b, muscles)) solveRows(b, rows);", "    while (holdStops(b, muscles, ask.within)) solveRows(b, rows);"),
("""function holdStops(b: WholeBodyWork, muscles: MuscleReading): boolean {""", """function holdStops(b: WholeBodyWork, muscles: MuscleReading, every: boolean): boolean {"""),
("""    if (!inLimb[i] || stopped[i] || !Number.isNaN(pinned[i]!)) continue;""", """    if ((!inLimb[i] && !every) || stopped[i] || !Number.isNaN(pinned[i]!)) continue;"""),
])
