# A dithered fast-row dash ($1 labels it; TAG makes each tree its own): every trial's first draw traced, kept as .tmp/walk/${OUT:-dtW}-<probe>.json.
cd /c/Users/ostro/RustroverProjects/auto-rpg-run || exit 1
git checkout -q -- . || exit 1
{ eval "$PATCH"; } && python ../auto-rpg/.tmp/walk/dbgL.py && python ../auto-rpg/.tmp/walk/dbgL3.py && python ../auto-rpg/.tmp/walk/dbgT2.py && echo "// $TAG" >> src/control/balance/carry.ts || exit 1
cd ../auto-rpg
B=body.mind.layers.motor.balance; V=body.mind.layers.view
paths="\"$B.reading.centre\",\"$B.reading.velocity\",\"$B.reading.ends.foot.left.load\",\"$B.reading.ends.foot.right.load\",\"$B.reading.ends.foot.left.middle\",\"$B.reading.ends.foot.right.middle\",\"$B.step.running\",\"$B.step.underway.flown\",\"$B.reading.groups\",\"$V.segments.lowerTrunk\",\"$V.segments.thigh.left.rotation\",\"$V.segments.thigh.right.rotation\",\"$V.segments.shank.left.rotation\",\"$V.segments.shank.right.rotation\",\"$B.plan.missed\",\"$B.reading.shortfall\",\"$B.plan.torques\",\"$B.reading.energy\",\"$B.plan.work\",\"$B.reading.predicted\",\"$B.plan.residual\",\"$B.plan.aims\",\"$B.plan.swing\",\"$B.plan.aimc\",\"$B.plan.act\",\"$B.plan.at\",\"$B.step.underway.swing.to\",\"$B.step.underway.swing.foot\",\"$B.step.underway.phase\",\"$B.plan.limits\",\"$B.reading.ends.foot.left.pushedAt\",\"$B.reading.ends.foot.right.pushedAt\",\"$B.reading.ends.foot.left.asked\",\"$B.reading.ends.foot.right.asked\",\"$B.step.underway.launched\",\"$B.reading.plan\",\"$B.reading.planVelocity\",\"script.orders.move\",\"$V.down\""
trials=$(for t in $(cat ${TRIALS:-.tmp/walk/trials.txt}); do printf '"%s",' $t; done); trials=${trials%,}
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[$trials],\"paths\":[$paths],\"every\":1}}")
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1); cp .tmp/hub/${TASK:-man-run-flying-mxrnkelf}/$p/trace.json ".tmp/walk/${OUT:-dtW}-$p.json"
(cd ../auto-rpg-run && git checkout -q -- .)
echo "== $1: $p $(echo "$out" | grep -o '[0-9]*/[0-9]* passed, [0-9]* down' | head -1)"
