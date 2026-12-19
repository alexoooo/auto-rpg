import io
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""    if (going && walks && past === end && !rolled && floor > high && phase === "swing") foot.memory.rolled = end;"""
b="""    // A flying step's stance (`WalkSwing.launch`) rolls onto its toes as the body passes them, its ankle pushing it off.
    const flies = phase === "swing" && swing !== null && "launch" in swing && swing.launch !== undefined;
    if (going && walks && past === end && !rolled && floor > high && phase === "swing") foot.memory.rolled = end;
    else if (going && walks && flies && !rolled) foot.memory.rolled = "front";"""
assert s.count(a)==1; s=s.replace(a,b); io.open(p,'w',encoding='utf8',newline='').write(s)
