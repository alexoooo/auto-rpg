import io, sys
def edit(p, a, b):
    s=io.open(p,encoding='utf8',newline='').read()
    assert s.count(a)==1, (p,a[:60]); s=s.replace(a,b); io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', """    ? { unloaded: sprungNow.unloaded, a: aimedAhead(sprungNow.a, r, u, bearing, owed, s.parts().mass, goal.heading) }
    : null;
""", """    ? { unloaded: sprungNow.unloaded, a: aimedAhead(sprungNow.a, r, u, bearing, owed, s.parts().mass, goal.heading) }
    : null;
  {
    const ph = goal.walk ? goal.walk[0] * hx + goal.walk[1] * hz : 0;
    if (sprung && ph <= 0 && u.x * hx + u.z * hz <= ph) {
      const back = sprung.a[0] * hx + sprung.a[2] * hz;
      if (back < 0) { sprung.a[0] -= back * hx; sprung.a[2] -= back * hz; }
    }
  }
""")
