import io, sys
at = sys.argv[1] if len(sys.argv) > 1 else "0"
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
("""    if (going && walks && past === end && !rolled && floor > high && phase === "swing") foot.memory.rolled = end;""",
 """    const sprung = phase === "swing" && !underway.flown && fliesOn(swing) && pastSole(s, foot) > AT;
    if (sprung && going && !rolled) foot.memory.rolled = "front";
    else if (going && walks && past === end && !rolled && floor > high && phase === "swing") foot.memory.rolled = end;""".replace("AT", at)),
])
