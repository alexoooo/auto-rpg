import io, sys
which = sys.argv[1:]
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
reps = []
if "pitch" in which: reps.append(("      pitch.on = running && speed > 0.1;", "      pitch.on = false;"))
if "turn" in which: reps.append(("      s.ask.turn = running ? RUN_TURN : 0;", "      s.ask.turn = 0;"))
edit('src/control/balance/balance.ts', reps)
