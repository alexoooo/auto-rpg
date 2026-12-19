import io
p='src/control/solve.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="  for (let r = 0; r < 6; r++) ask.root[r] = x[r]!;\n"
assert s.count(a)==1
b="""  { const cops: string[] = [];
    for (let k = 0; k < ask.limbs.length; k++) { const limb = ask.limbs[k]!; if (!bearsNow(limb)) continue; const o = ask.asked[k]!;
      if (o.force.y > 1) cops.push(`${(o.at.x + o.moment.z / o.force.y).toFixed(3)}|${(o.at.z - o.moment.x / o.force.y).toFixed(3)}|${o.force.y.toFixed(0)}|${o.force.x.toFixed(0)}|${o.force.z.toFixed(0)}`); }
    (ask.shortfall as unknown as { cop?: string }).cop = cops.join(";"); }
""" + a
s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)
