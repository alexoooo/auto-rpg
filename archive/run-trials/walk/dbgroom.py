import io
p='src/control/solve.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="  // The commands: every freedom but a pushed one.\n"
assert s.count(a)==1
b="""  { const room: string[] = [];
    for (const limb of bearing) for (const i of limb.memory.channels) { const t = b.torque[i]!; const sense = t >= 0 ? 1 : -1;
      room.push(`${muscles.channels[i]!.name}|${(t / muscles.strength(i, sense)).toFixed(2)}`); }
    (ask.shortfall as unknown as { room?: string }).room = room.join(";"); }
""" + a
s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)
