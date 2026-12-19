# Trace every dash trial with the paths the running measure reads ($1: label); print the probe id and the measure.
B=body.mind.layers.motor.balance; V=body.mind.layers.view
paths="\"$B.reading.centre\",\"$B.reading.velocity\",\"$B.step.underway.swing.foot\",\"$B.step.underway.flown\",\"$B.step.underway.phase\",\"$B.step.running\",\"$V.segments.lowerTrunk.rotation\""
trials=$(for t in $(cat .tmp/walk/trials.txt); do printf '"%s",' $t; done); trials=${trials%,}
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[$trials],\"paths\":[$paths],\"every\":2}}")
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1); echo "$1 $p $(echo "$out" | grep -o '[0-9]*/32 passed, [0-9]* down' | head -1)"
cp .tmp/hub/${TASK:-man-run-flying-mxrnkelf}/$p/trace.json ".tmp/walk/run-$p.json"
node .tmp/walk/run-read.cjs ".tmp/walk/run-$p.json" $2
