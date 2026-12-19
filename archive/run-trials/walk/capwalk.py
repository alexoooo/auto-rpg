import io
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
def rep(a,b):
    global s
    assert s.count(a)==1, a; s=s.replace(a,b)
rep("""    plan.on = false;
  }
  plan.bearing = goal ? bearing : null;""","""    plan.on = false;
  }
  // A stance landed from a flight, its plan having borne on none.
  const landed = plan.bearing !== null && plan.bearing.length === 0;
  plan.bearing = goal ? bearing : null;""")
rep("""    (plan as unknown as { capped?: boolean }).capped = undefined;""","""    (plan as unknown as { capped?: boolean }).capped = landed ? true : undefined;""")
io.open(p,'w',encoding='utf8',newline='').write(s)
