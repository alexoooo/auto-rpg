import io, sys
top = sys.argv[1]  # bounce seconds at 4 m/s
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/tuning.ts', [
("export const RUN_SPRING = { seconds: 0.14, length: 1.08, damping: 0.1, thrust: 0.04, ahead: 0.1 };",
 "export const RUN_SPRING = { seconds: 0.14, length: 1.08, damping: 0.1, thrust: 0.04, ahead: 0.1 };\n"
 "export function runBounce(speed: number): number {\n"
 "  return RUN_SPRING.seconds + (TOP - RUN_SPRING.seconds) * Math.min(Math.max((speed - 2) / 2, 0), 1);\n}".replace("TOP", top)),
])
edit('src/control/balance/carry.ts', [
("  const w = Math.PI / RUN_SPRING.seconds;", "  const w = Math.PI / runBounce(hypot(u.x, u.z));"),
])
s=io.open('src/control/balance/carry.ts',encoding='utf8',newline='').read()
import re
m=re.search(r'import \{([^}]*)\bRUN_SPRING\b([^}]*)\} from "\./tuning(\.ts)?";', s)
assert m, 'carry import'
s=s.replace(m.group(0), m.group(0).replace('RUN_SPRING', 'RUN_SPRING, runBounce',1))
io.open('src/control/balance/carry.ts','w',encoding='utf8',newline='').write(s)
edit('src/control/balance/swing.ts', [
("    const ahead = Math.min(Math.max(speed * RUN_SPRING.seconds / 2 - RAIBERT.gain",
 "    const ahead = Math.min(Math.max(speed * runBounce(speed) / 2 - RAIBERT.gain"),
("(cv.x * rx + cv.z * rz) * RUN_SPRING.seconds / 2;", "(cv.x * rx + cv.z * rz) * runBounce(speed) / 2;"),
])
s=io.open('src/control/balance/swing.ts',encoding='utf8',newline='').read()
m=re.search(r'import \{([^}]*)\bRUN_SPRING\b([^}]*)\} from "\./tuning(\.ts)?";', s)
assert m, 'swing import'
s=s.replace(m.group(0), m.group(0).replace('RUN_SPRING', 'runBounce',1))
io.open('src/control/balance/swing.ts','w',encoding='utf8',newline='').write(s)
