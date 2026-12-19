import io, sys
r = sys.argv[1]
p = 'src/skills/locomotion/run/index.ts'
s = io.open(p, encoding='utf-8', newline='').read()
old = 'const FLYING = { ...STRIDE_PUSH, flies: true, accel: 4 } as const;'
assert s.count(old) == 1
s = s.replace(old, 'const FLYING = { ...STRIDE_PUSH, rise: ' + r + ', flies: true, accel: 4 } as const;')
io.open(p, 'w', encoding='utf-8', newline='').write(s)
