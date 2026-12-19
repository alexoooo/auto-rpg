import io
p='src/control/solve.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="  // The commands: every freedom but a pushed one.\n"
assert s.count(a)==1
b="""  // How far past their strength the bearing legs' fore-and-aft freedoms are asked, at the most: one, within it (`strain`).
  let strain = 0;
  for (const limb of bearing) for (const i of limb.memory.channels) {
    if (!muscles.channels[i]!.name.endsWith("flexion")) continue;
    const t = b.torque[i]!;
    strain = Math.max(strain, Math.abs(t) / Math.max(muscles.strength(i, t >= 0 ? 1 : -1), 1e-9));
  }
  (ask as unknown as { strain?: number }).strain = strain;
""" + a
s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="  if (underway.phase === \"swing\" && (sprung ?"
assert s.count(a)==1, "carry"
b="""  // A spring asked past what its leg's muscles hold (`strain`, the solve's last) is asked within them: its stance goes on longer.
  const strain = (s.ask as unknown as { strain?: number }).strain ?? 0;
  if (sprung && strain > 1) for (let k = 0; k < 3; k++) sprung.a[k] = sprung.a[k]! / strain;
""" + a
s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)
