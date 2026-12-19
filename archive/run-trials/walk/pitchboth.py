import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/balance.ts', [
("""        const { on, force: f, at } = s.state.plan.push;
        if (on) {
          // The moment the plan's force makes at the bearing sole's middle about the centre, along the pitch's axis.
          const arm = s.scratch.v.copyFrom(at).subtractInPlace(centre);
          pitch.moment = Vector3.Dot(Vector3.CrossToRef(arm, f, arm), pitch.axis);
        } else {
          const carries = L.x * pitch.axis.x + L.z * pitch.axis.z;
          const wanted = Math.min(RUN_MOMENTUM.rate * (speed - RUN_MOMENTUM.from), RUN_MOMENTUM.most);
          pitch.moment = (wanted - carries) / RUN_MOMENTUM.seconds;
        }""",
"""        const { on, force: f, at } = s.state.plan.push;
        const carries = L.x * pitch.axis.x + L.z * pitch.axis.z;
        const wanted = Math.min(RUN_MOMENTUM.rate * (speed - RUN_MOMENTUM.from), RUN_MOMENTUM.most);
        pitch.moment = (wanted - carries) / RUN_MOMENTUM.seconds;
        if (on) {
          const arm = s.scratch.v.copyFrom(at).subtractInPlace(centre);
          pitch.moment += Vector3.Dot(Vector3.CrossToRef(arm, f, arm), pitch.axis);
        }"""),
])
