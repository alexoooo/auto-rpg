import io,sys
most=sys.argv[1]
def sub(p, pairs):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in pairs:
        assert s.count(a)==1, (p,a); s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
sub('src/control/balance/balance.ts', [("""    underway.flown = underway.lifted && underway.bore && (underway.launched || !bearing);""",
"""    // Launched, its bearing leg pushes on to the flight's rise, and flies once it has it, its sole has left, or
    // `PUSH_OFF_SECONDS` have passed.
    const held = underway as unknown as { pushed?: number };
    if (underway.launched) held.pushed = (held.pushed ?? 0) + dt;
    const swing = underway.swing;
    const risen = "launch" in swing && swing.launch !== undefined && s.state.reading.velocity.y >= swing.launch;
    underway.flown = underway.lifted && underway.bore && (!bearing || underway.launched && (risen || (held.pushed ?? 0) >= PUSH_OFF_SECONDS));"""),
("""const RUN_TURN = 10;
""","""const RUN_TURN = 10;

/** The most a launched stance pushes on before it flies, s. */
const PUSH_OFF_SECONDS = %s;
""" % most)])
sub('src/control/balance/carry.ts', [("""  const ay = gain.error * (high - r.y) - gain.rate * (u.y - launch);""",
"""  // Launched, it pushes on to its flight's rise, past the ceiling.
  const ay = leaving && underway.phase === "swing" && underway.launched ? (launch - u.y) / 0.03
    : gain.error * (high - r.y) - gain.rate * (u.y - launch);""")])
