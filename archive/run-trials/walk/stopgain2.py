# On the landed stop: a flying step slowing lands K s per m/s of the pace owed past its neutral point (RAIBERT.gain speeding).
import io, os
K=os.environ['K']
def edit(p, a, b):
    s=io.open(p,encoding='utf8',newline='').read(); assert s.count(a)==1, a; io.open(p,'w',encoding='utf8',newline='').write(s.replace(a,b))
edit('src/control/balance/step.ts', "RAIBERT.gain * Math.max(goes - v, 0)", "(goes < v ? %s : RAIBERT.gain) * (goes - v)" % K)
edit('src/control/balance/swing.ts', "RAIBERT.gain * Math.max(goes - speed, 0)", "(goes < speed ? %s : RAIBERT.gain) * (goes - speed)" % K)
