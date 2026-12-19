import sys
root,which=sys.argv[1],sys.argv[2:]
def edit(p,pairs):
  p=root+'/'+p; s=open(p,'rb').read().decode()
  for a,b in pairs:
    assert s.count(a)==1,(p,a); s=s.replace(a,b)
  open(p,'wb').write(s.encode())
C='src/skills/locomotion/walk-run/walk-run/cycle-run.ts'; G='src/skills/locomotion/walk-run/walk-run/gait-scale.ts'; J='assets/skills/locomotion/walk-run/its-way.json'
if 'lean' in which:
  edit(C,[("""  readonly strideSpeed?: number;
""","""  readonly strideSpeed?: number;
  /**
   * The share of the blended clip's own trunk lean (its `lean`, at the pace the cycle runs) asked
   * on top of `lean`: a lean that grows and falls with the pace as its runners' does. None, none.
   */
  readonly clipLean?: number;
"""),('"armBack", "strideSpeed"] as const;','"armBack", "strideSpeed", "clipLean"] as const;'),
  ("(run.flies === undefined || run.flies > 0)","(run.flies === undefined || run.flies > 0) && (run.clipLean === undefined || run.clipLean >= 0)"),
  ("const asked = p.lean ","const asked = p.lean + (p.clipLean ?? 0) * blended.lean ")])
  edit(G,[('strideSpeed: "same",','strideSpeed: "same", clipLean: "same",')])
  edit(J,[('        "lean": 0.2,\n','        "lean": 0,\n        "clipLean": 1,\n')])
if 'stop' in which:
  edit(C,[("(run.stepBrake === undefined || run.stepBrake > 0)","(run.stepBrake === undefined || run.stepBrake >= 0)"),
  ("   * is the body's speed less `stepBrake` m/s, held to the next landing;","   * is the body's speed less `stepBrake` m/s (0: its own, braking by where its soles are placed alone), held to the next landing;")])
  edit(J,[('        "stepBrake": 1.2,\n','        "stepBrake": 0,\n')])
