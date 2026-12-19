import io, sys
v = sys.argv[1]
p = 'src/control/balance/tuning.ts'
s = io.open(p, encoding='utf-8', newline='').read()
old = 'export const RUN_HOLD = 0.575;'
assert s.count(old) == 1
s = s.replace(old, 'export const RUN_HOLD = ' + v + ';')
io.open(p, 'w', encoding='utf-8', newline='').write(s)
