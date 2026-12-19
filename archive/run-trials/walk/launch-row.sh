# Traces the worktree's flying steps' launch on 7795aecf, dfa1796f: asked against delivered, the legs' channels at their ceilings
B=body.mind.layers.motor.balance; V=body.mind.layers.view; M=body.muscles
ch=""; for i in 16 17 18 19 20 21 29 30 31 32 33 34; do ch="$ch,\"$M.activation.$i\""; done
paths="\"$B.step.underway.swing.launch\",\"$B.step.underway.swing.flies\",\"$B.step.underway.swing.foot\",\"$B.step.underway.flown\",\"$B.step.underway.phase\",\"$B.step.underway.lifted\",\"$B.reading.centre\",\"$B.reading.velocity\",\"$B.reading.plan\",\"$B.reading.planVelocity\",\"$B.plan.missed\",\"$V.segments.foot.left.position\",\"$V.segments.foot.right.position\"$ch"
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[\"7795aecf\",\"dfa1796f\"],\"paths\":[$paths],\"every\":1}}")
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1); echo "$1 $p $(echo "$out" | grep -o '[0-9]*/32 passed, [0-9]* down' | head -1)"
cp .tmp/hub/man-run-balance-mxp5uul1/$p/trace.json ".tmp/walk/trace-$p.json"
