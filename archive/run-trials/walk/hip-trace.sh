# $1 label; traces the worktree's first strides on 7795aecf; prints the probe code
B=body.mind.layers.motor.balance; V=body.mind.layers.view; R=body.mind.skills.legs.legs.gaits.2.motion; M=body.muscles
ch=""; for i in 16 17 18 29 30 31; do ch="$ch,\"$M.activation.$i\",\"$M.pulled.$i\",\"$M.ceiling.$i\""; done
paths="\"$R.run.lean\",\"$R.run.bank\",\"$R.run.phase\",\"$R.run.pace\",\"$R.run.steer\",\"$R.runMotion.running\",\"$V.root.rotation\",\"$V.segments.upperTrunk.rotation\",\"$V.legs.ends.0.touching\",\"$V.legs.ends.1.touching\",\"$V.legs.ends.2.touching\",\"$V.legs.ends.3.touching\",\"$V.segments.foot.left.position\",\"$V.segments.foot.right.position\",\"$B.reading.centre\",\"$B.reading.velocity\",\"$M.channels.16.name\",\"$M.channels.17.name\",\"$M.channels.18.name\",\"$M.channels.29.name\"$ch"
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[\"7795aecf\"],\"paths\":[$paths],\"every\":1}}")
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1); echo "$1 $p $(echo "$out" | grep -o '[0-9]*/32 passed, [0-9]* down' | head -1)"
