import io
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
def rep(a,b):
    global s
    assert s.count(a)==1, a; s=s.replace(a,b)
rep("""    ? springOf(r, u, bearing, plan as unknown as { rest?: number; capped?: boolean }) : null;""","""    ? springOf(r, u, bearing, plan as unknown as { rest?: number; capped?: boolean }) : null;
  // It takes off as its spring unloads, once the body has risen in its stance: not from a body only coming down the leg.
  const held = plan as unknown as { rose?: boolean };
  if (sprung && u.y > 0) held.rose = true;""")
rep("(sprung ? sprung.unloaded && u.y > 0 :","(sprung ? sprung.unloaded && held.rose === true :")
rep("""    (plan as unknown as { capped?: boolean }).capped = undefined;""","""    (plan as unknown as { capped?: boolean }).capped = undefined;
    (plan as unknown as { rose?: boolean }).rose = undefined;""")
io.open(p,'w',encoding='utf8',newline='').write(s)
