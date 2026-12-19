B=body.mind.layers.motor.balance; V=body.mind.layers.view
paths="\"$B.reading.place\",\"$B.reading.support\",\"$B.step.shift.now\",\"$B.step.shift.capture\",\"$B.reading.plan\",\"$B.reading.planVelocity\",\"$B.reading.centre\",\"$B.reading.velocity\",\"$B.plan.missed\",\"$B.step.underway.swing.foot\",\"$B.step.underway.phase\",\"$B.step.underway.swing.flies\",\"$B.step.underway.swing.capture\",\"$B.step.running\",\"$V.segments.foot.left.position\",\"$V.segments.foot.right.position\""
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[\"7795aecf\"],\"paths\":[$paths],\"every\":1}}")
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1); echo "$1 $p $(echo "$out" | grep -o '[0-9]*/32 passed, [0-9]* down' | head -1)"
cp .tmp/hub/man-run-balance-mxp5uul1/$p/trace.json ".tmp/walk/trace-$p.json"
