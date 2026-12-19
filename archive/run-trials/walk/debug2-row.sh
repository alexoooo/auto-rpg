B=body.mind.layers.motor.balance; V=body.mind.layers.view; M=body.muscles
paths="\"$B.reading.centre\",\"$B.reading.velocity\",\"$B.plan.missed\",\"$B.step.underway.swing.foot\",\"$B.step.underway.swing.to\",\"$B.step.underway.lifted\",\"$B.step.striding\",\"$B.step.underway.whose\",\"$B.step.underway.swing.debug\",\"$B.step.underway.swing.seconds\",\"$B.step.underway.time\",\"$B.step.underway.flown\",\"$B.step.underway.phase\",\"$B.step.running\",\"$V.segments.foot.left.position\",\"$V.segments.foot.right.position\",\"$V.segments.lowerTrunk.rotation\""
for s in left right; do for j in "hip.$s flexion" "knee.$s flexion" "ankle.$s dorsiflexion"; do paths="$paths,\"$V.angles.$j\""; done; done
for i in 16 19 20 29 32 33; do paths="$paths,\"$M.activation.$i\""; done
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[\"7795aecf\",\"$2\"],\"paths\":[$paths],\"every\":1}}")
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1); echo "$1 $p $(echo "$out" | grep -o '[0-9]*/32 passed, [0-9]* down' | head -1)"
cp .tmp/hub/man-run-balance-mxp5uul1/$p/trace.json ".tmp/walk/trace-$p.json"
