# A dithered dash ($1 labels it; DITHER scales the offsets): every trial traced with the map's readings, kept as .tmp/walk/dith-<probe>.json.
cd /c/Users/ostro/RustroverProjects/auto-rpg-run || exit 1
git checkout -q -- . || exit 1
python ../auto-rpg/.tmp/walk/ditherstop.py && { [ -z "$TAG" ] || echo "// $TAG" >> src/control/balance/carry.ts; } && python ../auto-rpg/.tmp/walk/dbgask.py && python ../auto-rpg/.tmp/walk/dbgL.py && python ../auto-rpg/.tmp/walk/dbgL3.py || exit 1
npx tsc --noEmit -p . 2>&1 | head -3
cd ../auto-rpg
B=body.mind.layers.motor.balance; V=body.mind.layers.view
paths="\"$B.reading.centre\",\"$B.reading.velocity\",\"$B.reading.ends.foot.left.load\",\"$B.reading.ends.foot.right.load\",\"$B.reading.ends.foot.left.middle\",\"$B.reading.ends.foot.right.middle\",\"$B.step.running\",\"$B.step.underway.flown\",\"$B.reading.groups\",\"$V.segments.lowerTrunk\",\"$B.plan.dbg\",\"$B.plan.dA\",\"$B.plan.dS\",\"script.orders.move\",\"$B.plan.velocity\""
trials=$(for t in $(cat .tmp/walk/trials.txt); do printf '"%s",' $t; done); trials=${trials%,}
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[$trials],\"paths\":[$paths],\"every\":1}}")
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1); cp .tmp/hub/${TASK:-man-run-flying-mxrnkelf}/$p/trace.json ".tmp/walk/dstop-$p.json"
(cd ../auto-rpg-run && git checkout -q -- .)
echo "== $1: $p $(echo "$out" | grep -o '[0-9]*/32 passed, [0-9]* down' | head -1)"
