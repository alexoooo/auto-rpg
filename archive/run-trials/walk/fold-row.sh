B=body.mind.layers.motor.balance; V=body.mind.layers.view; M=body.mind.layers.motor
paths="\"$B.reading.centre\",\"$B.reading.velocity\",\"$B.step.underway.swing.foot\",\"$B.step.underway.flown\",\"$B.step.underway.launched\",\"$B.step.underway.phase\",\"$V.segments.foot.left.position\",\"$V.segments.foot.right.position\",\"$M.commanded.foot.left\",\"$M.effectors.foot.left\",\"$V.angles.knee.left flexion\",\"body.muscles.activation.19\""
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[\"56602890\"],\"paths\":[$paths],\"every\":1}}")
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1); echo "$1 $p $(echo "$out" | grep -o '[0-9]*/32 passed, [0-9]* down' | head -1)"
cp .tmp/hub/man-run-balance-mxp5uul1/$p/trace.json ".tmp/walk/trace-$p.json"
