# A dithered fast-row dash ($1 labels it; TAG makes each tree its own): every trial's first draw traced, kept as .tmp/walk/dfast-<probe>.json.
cd /c/Users/ostro/RustroverProjects/auto-rpg-run || exit 1
git checkout -q -- . || exit 1
python ../auto-rpg/.tmp/walk/holdearly3.py 0.5 && K=0.01 python ../auto-rpg/.tmp/walk/speedspring.py && python ../auto-rpg/.tmp/walk/ditherfast.py && python ../auto-rpg/.tmp/walk/dbgask.py && python ../auto-rpg/.tmp/walk/dbgL.py && python ../auto-rpg/.tmp/walk/dbgL3.py && echo "// $TAG" >> src/control/balance/carry.ts || exit 1
cd ../auto-rpg
B=body.mind.layers.motor.balance; V=body.mind.layers.view
paths="\"$B.reading.centre\",\"$B.reading.velocity\",\"$B.reading.ends.foot.left.load\",\"$B.reading.ends.foot.right.load\",\"$B.reading.ends.foot.left.middle\",\"$B.reading.ends.foot.right.middle\",\"$B.step.running\",\"$B.step.underway.flown\",\"$B.reading.groups\",\"$V.segments.lowerTrunk\",\"$V.segments.thigh.left.rotation\",\"$V.segments.thigh.right.rotation\",\"$V.segments.shank.left.rotation\",\"$V.segments.shank.right.rotation\",\"$B.plan.dbg\",\"$B.plan.dA\",\"$B.plan.dS\",\"script.orders.move\",\"$V.down\""
trials=$(for t in $(cat .tmp/walk/trials.txt); do printf '"%s",' $t; done); trials=${trials%,}
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[$trials],\"paths\":[$paths],\"every\":1}}")
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1); cp .tmp/hub/man-run-flying-mxrnkelf/$p/trace.json ".tmp/walk/dfast-$p.json"
(cd ../auto-rpg-run && git checkout -q -- .)
echo "== $1: $p $(echo "$out" | grep -o '[0-9]*/[0-9]* passed, [0-9]* down' | head -1)"
