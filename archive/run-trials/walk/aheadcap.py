import io, sys
K = sys.argv[1]
def edit(p, a, b):
    s = io.open(p, encoding='utf8', newline='').read()
    assert s.count(a) == 1, (p, a[:70])
    s = s.replace(a, b)
    io.open(p, 'w', encoding='utf8', newline='').write(s)
edit('src/control/balance/swing.ts', """    const ahead = Math.min(Math.max(speed * RUN_SPRING.seconds / 2 - raibertGain(goes, speed) * (goes - speed), 0), 0.5 * reach)
      + RUN_BRAKE.land * Math.max(speed - asked, 0);""", """    const ahead = Math.min(Math.min(Math.max(speed * RUN_SPRING.seconds / 2 - raibertGain(goes, speed) * (goes - speed), 0), 0.5 * reach)
      + RUN_BRAKE.land * Math.max(speed - asked, 0), """ + K + """ * reach);""")
