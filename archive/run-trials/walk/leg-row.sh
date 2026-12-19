B=body.mind.layers.motor.balance; V=body.mind.layers.view; M=body.muscles
paths="\"$B.reading.centre\",\"$B.reading.velocity\",\"$B.plan.missed\",\"$B.step.underway.swing.foot\",\"$B.step.underway.phase\",\"$B.step.running\",\"$V.segments.foot.left.position\",\"$V.segments.foot.right.position\""
for s in left right; do for j in "hip.$s flexion" "knee.$s flexion" "ankle.$s dorsiflexion"; do paths="$paths,\"$V.angles.$j\""; done; done
for i in 16 19 20 29 32 33; do paths="$paths,\"$M.activation.$i\",\"$M.pulled.$i\""; done
paths="$paths,\"body.toes.foot.left.bend\",\"body.toes.foot.right.bend\""
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[\"7795aecf\"],\"paths\":[$paths],\"every\":1}}")
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1); echo "$1 $p $(echo "$out" | grep -o '[0-9]*/32 passed, [0-9]* down' | head -1)"
cp .tmp/hub/man-run-balance-mxp5uul1/$p/trace.json ".tmp/walk/trace-$p.json"
