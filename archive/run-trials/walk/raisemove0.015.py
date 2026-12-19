import io
p = 'src/skills/locomotion/run/run/learned-run.ts'
s = io.open(p, encoding='utf-8', newline='').read()
old = '''    if (a[12] === 0 && a[13] === 0) return driven;
    return { ...driven, goal: { ...driven.goal, height: driven.goal.height + a[12]! * scale.height,
      heading: driven.goal.heading + mirror * a[13]! * scale.heading } };'''
assert s.count(old) == 1, 'block'
s = s.replace(old, '    return { ...driven, goal: { ...driven.goal, height: driven.goal.height + (moving ? 0.015 : 0) } };')
io.open(p, 'w', encoding='utf-8', newline='').write(s)
