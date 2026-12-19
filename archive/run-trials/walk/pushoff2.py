import io,sys
tau=sys.argv[1]
def sub(p, pairs):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in pairs:
        assert s.count(a)==1, (p,a); s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
sub('src/control/balance/balance.ts', [("""    underway.flown = underway.lifted && underway.bore && (underway.launched || !bearing);""",
"""    underway.flown = underway.lifted && underway.bore && !bearing;""")])
sub('src/control/balance/carry.ts', [("""  const ay = gain.error * (high - r.y) - gain.rate * (u.y - launch);""",
"""  // Launched, it pushes on to its flight's rise, past the ceiling, until its sole leaves.
  const ay = leaving && underway.phase === "swing" && underway.launched ? (launch - u.y) / PUSH_OFF_SECONDS
    : gain.error * (high - r.y) - gain.rate * (u.y - launch);"""),
("""/**
 * The least time, s, a pivot is chosen for""","""/** How fast a launched stance's plan comes to its flight's rise, s. */
const PUSH_OFF_SECONDS = %s;

/**
 * The least time, s, a pivot is chosen for""" % tau)])
