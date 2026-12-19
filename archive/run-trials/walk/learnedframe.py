import io
p = 'src/skills/locomotion/run/run/learned-run.ts'
s = io.open(p, encoding='utf-8', newline='').read()
old = '    const h = motion.state.runMotion.heading;\n'
assert s.count(old) == 1
s = s.replace(old, '    const h = motion.heading;\n')
io.open(p, 'w', encoding='utf-8', newline='').write(s)
