# A running body takes a change of the walk asked only once a bearing sole is behind the centre (past its stance's middle):
# the walk it goes by is held until then. Probe only (a module map keyed by the state).
import io
p='src/control/balance/balance.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="    command(muscles, goal, dt) {\n      commandStep(s, muscles, goal, dt);"
b="""    command(muscles, goal, dt) {
      const G = globalThis as unknown as { heldWalk?: WeakMap<object, { walk: unknown }> };
      G.heldWalk ??= new WeakMap();
      const kept = G.heldWalk.get(s.state);
      const c = s.state.reading.centre;
      const v = s.state.reading.velocity;
      const past = s.feet.some((f) => (s.state.reading.ends[f.name]?.load ?? 0) > 0.33 && (c.x - f.middle.x) * v.x + (c.z - f.middle.z) * v.z > 0);
      if (goal && kept && s.state.step.running && !past && kept.walk !== goal.walk) goal = { ...goal, walk: kept.walk } as typeof goal;
      else G.heldWalk.set(s.state, { walk: goal?.walk });
      commandStep(s, muscles, goal, dt);"""
assert s.count(a)==1; io.open(p,'w',encoding='utf8',newline='').write(s.replace(a,b))
