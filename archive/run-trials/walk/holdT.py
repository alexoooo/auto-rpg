import io, sys
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/swing.ts', [
("    const ahead = Math.min(Math.max(speed * RUN_SPRING.seconds / 2 - ", "    const ahead = Math.min(Math.max(speed * RAIBERT.stance / 2 - "),
])
