import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
("""    if (going && walks && past === end && !rolled && floor > high && phase === "swing") foot.memory.rolled = end;""",
"""    const springs = phase === "swing" && swing !== null && fliesOn(swing) && !underway.flown;
    const lengthens = (r.x - foot.middle.x) * u.x + r.y * u.y + (r.z - foot.middle.z) * u.z > 0;
    if (springs && going && lengthens && !rolled) foot.memory.rolled = "front";
    else if (going && walks && past === end && !rolled && floor > high && phase === "swing") foot.memory.rolled = end;"""),
])
