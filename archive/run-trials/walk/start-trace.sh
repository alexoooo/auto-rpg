# $1 label; traces the worktree's start on two trials; prints the probe code
B=body.mind.layers.motor.balance; V=body.mind.layers.view
paths="\"$B.reading.centre\",\"$B.reading.velocity\",\"$B.plan.at\",\"$B.reading.place\",\"$B.reading.ends.foot.left.middle\",\"$B.reading.ends.foot.right.middle\",\"$B.reading.facing\",\"$B.step.underway.phase\",\"$B.step.underway.whose\",\"$B.step.underway.swing.foot\",\"$B.step.underway.swing.to\",\"$B.step.underway.swing.handover\",\"$V.root.rotation\",\"$V.segments.upperTrunk.rotation\",\"$V.down\",\"body.mind.skills.legs.legs.gaits.2.motion.runMotion.running\",\"body.mind.skills.legs.legs.choice.gait\""
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[\"7795aecf\",\"b5aa3c71\"],\"paths\":[$paths],\"every\":2}}")
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1); echo "$1 $p $(echo "$out" | grep -o '[0-9]*/32 passed, [0-9]* down' | head -1)"
