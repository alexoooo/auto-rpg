import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [
("""  let free = 0;
  for (let r = 0; r < 6; r++) free += along[r]! * (R.bias[r]! - g[r]!);
  const at = openRow(b, rows++, (ask.pitch.moment - free) * scale, ask.pitch.weight);""",
"""  let free = 0;
  for (let r = 0; r < 6; r++) free += along[r]! * (R.bias[r]! - g[r]!);
  const { spin } = ask.aim;
  let turns = 0;
  for (let r = 0; r < 6; r++) turns += along[r]! * (R.mass[r]![0]! * spin.x + R.mass[r]![1]! * spin.y + R.mass[r]![2]! * spin.z);
  const at = openRow(b, rows++, (ask.pitch.moment + turns - free) * scale, ask.pitch.weight);"""),
])
