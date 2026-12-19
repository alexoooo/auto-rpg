B=body.mind.layers.motor.balance; V=body.mind.layers.view
paths="\"$B.reading.centre\",\"$B.reading.velocity\",\"$B.step.underway.swing.foot\",\"$B.step.underway.swing.to\",\"$B.step.underway.swing.seconds\",\"$B.step.underway.swing.flight\",\"$B.step.underway.swing.launch\",\"$B.step.underway.time\",\"$B.step.underway.flown\",\"$B.step.underway.met\",\"$B.step.underway.phase\",\"$B.step.running\",\"$V.segments.foot.left.position\",\"$V.segments.foot.right.position\""
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[\"7795aecf\"],\"paths\":[$paths],\"every\":1}}")
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1); echo "$1 $p $(echo "$out" | grep -o '[0-9]*/32 passed, [0-9]* down' | head -1)"
cp .tmp/hub/man-run-balance-mxp5uul1/$p/trace.json ".tmp/walk/trace-$p.json"
