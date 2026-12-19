import io
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="  if (underway.phase !== \"swing\" || !underway.lifted || !reading.ends[foot.name]!.touching) return false;\n  const folding = underway.flown && \"flies\" in underway.swing && underway.swing.flies !== undefined;\n  return underway.swing.foot === foot.name || folding;\n"
assert s.count(a)==1
b="  if (underway.phase !== \"swing\" || !underway.lifted) return false;\n  const folding = underway.flown && \"flies\" in underway.swing && underway.swing.flies !== undefined;\n  if (!reading.ends[foot.name]!.touching && !(folding && underway.swing.foot !== foot.name)) return false;\n  return underway.swing.foot === foot.name || folding;\n"
s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)
