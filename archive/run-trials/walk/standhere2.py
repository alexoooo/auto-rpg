import io, sys
K = sys.argv[1]
def edit(p, a, b):
    s=io.open(p,encoding='utf8',newline='').read()
    assert s.count(a)==1, (p,a[:60]); s=s.replace(a,b); io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', """  const [gx, gz] = withinSupport(pressureRegions(balance), goal.centre?.[0] ?? reading.support.x, goal.centre?.[1] ?? reading.support.z, 0);
  reading.place.set(gx, 0, gz);
  return [gain.error * (gx - r.x) - gain.rate * u.x, gain.error * (gz - r.z) - gain.rate * u.z];
}""", """  const flown = stepTuning.flies === true && !goal.centre;
  const [gx, gz] = withinSupport(pressureRegions(balance), flown ? r.x : goal.centre?.[0] ?? reading.support.x,
    flown ? r.z : goal.centre?.[1] ?? reading.support.z, 0);
  reading.place.set(gx, 0, gz);
  (globalThis as unknown as { dbgW?: string }).dbgW = `${flown ? 1 : 0}:${(gx - r.x).toFixed(3)}:${(gz - r.z).toFixed(3)}`;
  const rate = flown ? gain.rate * """ + K + """ : gain.rate;
  return [gain.error * (gx - r.x) - rate * u.x, gain.error * (gz - r.z) - rate * u.z];
}""")

edit('src/control/balance/balance.ts', "      const { aim } = s.work;\n      if (!aim.on) return null;\n",
"      const { aim } = s.work;\n      { const g = globalThis as unknown as { dbgW?: string }; (s.state.plan as unknown as { dbgW?: unknown }).dbgW = g.dbgW; g.dbgW = ''; }\n      if (!aim.on) return null;\n")
