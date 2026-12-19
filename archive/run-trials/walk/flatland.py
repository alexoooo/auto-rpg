import io
p='src/control/balance/swing.ts'; s=io.open(p,encoding='utf8',newline='').read()
reps=[("  spare: number,\n  work: Quaternion,\n  out: Quaternion,\n): Quaternion {\n  turnAboutToRef(Vector3.UpReadOnly, heading, out);",
       "  spare: number,\n  work: Quaternion,\n  out: Quaternion,\n  sole = false,\n): Quaternion {\n  turnAboutToRef(Vector3.UpReadOnly, heading, out);"),
      ("withinRange(pitch!.spec, spare, Math.max(flat, -pitch!.spec.bind.value)));",
       "withinRange(pitch!.spec, spare, sole ? flat : Math.max(flat, -pitch!.spec.bind.value)));"),
      ("  landingTurnToRef(foot, heading, swing.lean, BALANCE_ANKLE_SPARE, body.scratch.footTurn, level);",
       "  landingTurnToRef(foot, heading, swing.lean, BALANCE_ANKLE_SPARE, body.scratch.footTurn, level, \"flies\" in swing && swing.flies !== undefined);")]
for a,b in reps:
    assert s.count(a)==1, a
    s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)
