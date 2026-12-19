import io, sys
lead = sys.argv[1]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="  const sprung = flying && underway.phase === \"swing\" && !underway.flown && bearing !== null\n    ? springOf(r, u, bearing, plan as unknown as { rest?: number; capped?: boolean }) : null;"
assert s.count(a)==1, "sprung"
b=a.replace("const sprung", "const sprungNow") + f"""
  const sprung = sprungNow && bearing ? {{ unloaded: sprungNow.unloaded, a: aimedAhead(sprungNow.a, r, u, bearing, {lead}) }} : null;"""
s=s.replace(a,b)
a="const RUN_SPRING ="
b="""/** A spring's acceleration `a` its upward part kept, along the leg from `sole` to where the centre will be `lead` s on. */
function aimedAhead(a: [number, number, number], r: Vector3, u: Vector3, sole: FootState, lead: number): [number, number, number] {
  const dx = r.x + u.x * lead - sole.middle.x, dy = r.y + u.y * lead, dz = r.z + u.z * lead - sole.middle.z;
  const k = a[1] / dy;
  return [k * dx, a[1], k * dz];
}
""" + a
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)
