import io
p='src/control/solve.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="  // The commands: every freedom but a pushed one.\n"
assert s.count(a)==1
b="""  { const over: string[] = [];
    for (const limb of bearing) for (const i of limb.memory.channels) { const t = b.torque[i]!; const sense = t >= 0 ? 1 : -1; const st = muscles.strength(i, sense);
      if (Math.abs(t) > st) over.push(`${muscles.channels[i]!.name}|${t.toFixed(0)}|${(sense * st).toFixed(0)}`); }
    (ask.shortfall as unknown as { over?: string }).over = over.join(";"); }
""" + a
s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)
