import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [("        if (!ask.turn || ask.pitch.on) rigidTurn(b, R, x);",
"""        if (!ask.turn || ask.pitch.on) rigidTurn(b, R, x);
        if (ask.pitch.on) {
          const e = ask.pitch.axis;
          const { spin } = ask.aim;
          const off = (spin.x - b.y[0]!) * e.x + (spin.y - b.y[1]!) * e.y + (spin.z - b.y[2]!) * e.z;
          b.y[0] = b.y[0]! + off * e.x;
          b.y[1] = b.y[1]! + off * e.y;
          b.y[2] = b.y[2]! + off * e.z;
        }""")])
