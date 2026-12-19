import io
p = 'src/skills/locomotion/run/run/learned-run.ts'
s = io.open(p, encoding='utf-8', newline='').read()
old = '    const scale = settings.balanceScale;\n'
assert s.count(old) == 1
s = s.replace(old, '    const scale = { height: settings.balanceScale.height, heading: 0 };\n')
io.open(p, 'w', encoding='utf-8', newline='').write(s)
