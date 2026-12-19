# $1 label; traces the worktree's walk on 7795aecf, legs' channels and balance's step; prints the probe code
B=body.mind.layers.motor.balance; V=body.mind.layers.view; M=body.muscles
ch=""; for i in 16 17 18 19 20 21 29 30 31 32 33 34; do ch="$ch,\"$M.pulled.$i\",\"$M.activation.$i\""; done
paths="\"$V.root.rotation\",\"$B.step.stride\",\"$V.segments.foot.left.position\",\"$V.segments.foot.right.position\",\"$B.reading.centre\",\"$B.reading.velocity\",\"$B.pace\",\"$B.plan.crouch\",\"$B.step.underway\",\"$B.step.underway.flown\",\"$B.step.underway.phase\"$ch"
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[\"f7e948b2\",\"dfa1796f\"],\"paths\":[$paths],\"every\":1}}")
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1); echo "$1 $p $(echo "$out" | grep -o '[0-9]*/32 passed, [0-9]* down' | head -1)"
