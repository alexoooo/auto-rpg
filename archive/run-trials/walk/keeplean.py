import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [("        if (!ask.turn || ask.pitch.on) rigidTurn(b, R, x);", "        if (!ask.turn) rigidTurn(b, R, x);")])
