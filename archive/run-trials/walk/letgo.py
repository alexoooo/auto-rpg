import io
p = 'src/control/balance/carry.ts'
s = io.open(p, encoding='utf8', newline='').read()
a = "  const launches = sprung ? sprung.unloaded && u.y > 0 :"
assert s.count(a) == 1
s = s.replace(a, "  const launches = sprung ? sprung.unloaded && (u.y > 0 || past >= 0) :")
io.open(p, 'w', encoding='utf8', newline='').write(s)
