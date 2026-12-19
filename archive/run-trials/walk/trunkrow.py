# Rows on the braking stance's trunk: MOST, the push lever's reach while slowing; LEAN, the lean's weight while slowing;
# CAP, the most a braking landing goes past its neutral point, m.
import io, os
MOST=os.environ.get('MOST'); LEAN=os.environ.get('LEAN'); CAP=os.environ.get('CAP')
def edit(p, a, b):
    s=io.open(p,encoding='utf8',newline='').read(); assert s.count(a)==1, a; io.open(p,'w',encoding='utf8',newline='').write(s.replace(a,b))
if MOST:
    edit('src/control/balance/carry.ts', "  const lever = Math.min(Math.max(moved, -RUN_LINE.most), RUN_LINE.most);",
         "  const most = over > 0 ? %s : RUN_LINE.most;\n  const lever = Math.min(Math.max(moved, -most), most);" % MOST)
if LEAN:
    edit('src/control/balance/carry.ts', "RUN_LINE.lean * (lean - pelvisLean", "(slowing > 0 ? %s : RUN_LINE.lean) * (lean - pelvisLean" % LEAN)
if CAP:
    edit('src/control/balance/step.ts', "raibertGain(goes, v) * (goes - v)", "Math.max(raibertGain(goes, v) * (goes - v), -%s)" % CAP)
    edit('src/control/balance/swing.ts', "raibertGain(goes, speed) * (goes - speed)", "Math.max(raibertGain(goes, speed) * (goes - speed), -%s)" % CAP)
