# Trace every dash trial's first draw with patch command $2 applied ($1 labels it): .tmp/walk/fall-<probe>.json.
cd /c/Users/ostro/RustroverProjects/auto-rpg-run && git checkout -q -- . && { eval "$2" || exit 1; } && npx tsc --noEmit -p . | head -3
cd ../auto-rpg
B=body.mind.layers.motor.balance; V=body.mind.layers.view
paths="\"$B.reading.centre\",\"$B.reading.velocity\",\"$B.reading.momentum\",\"$B.step.underway.swing.foot\",\"$B.step.underway.flown\",\"$B.step.underway.phase\",\"$B.step.running\",\"$V.segments.lowerTrunk.rotation\",\"$B.reading.ends.foot.left.load\",\"$B.reading.ends.foot.right.load\",\"$B.reading.ends.foot.left.middle\",\"$B.reading.ends.foot.right.middle\",\"$B.plan.velocity\",\"script.orders.move\",\"body.mind.layers.view.down\",\"$B.step.underway.swing\",\"$B.step.underway.seconds\""
trials=$(for t in $(cat .tmp/walk/trials.txt); do printf '"%s",' $t; done); trials=${trials%,}
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[$trials],\"paths\":[$paths],\"every\":1}}")
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1); cp .tmp/hub/man-run-flying-mxrnkelf/$p/trace.json ".tmp/walk/fall-$p.json"
(cd ../auto-rpg-run && git checkout -q -- .)
echo "== $1: $p .tmp/walk/fall-$p.json"
