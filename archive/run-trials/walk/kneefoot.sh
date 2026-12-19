# Every trial's first draw, the knees and soles at each landing: $1 label, $PATCH run in the trial copy.
cd /c/Users/ostro/RustroverProjects/auto-rpg-run || exit 1
git checkout -q -- . || exit 1
{ eval "${PATCH:-true}"; } || exit 1
npx tsc --noEmit -p . | head -3
cd ../auto-rpg
B=body.mind.layers.motor.balance; S=body.mind.layers.view.segments
paths="\"$B.reading.centre\",\"$B.reading.velocity\",\"$B.reading.ends.foot.left.touching\",\"$B.reading.ends.foot.right.touching\",\"$S.thigh.left.rotation\",\"$S.shank.left.rotation\",\"$S.thigh.right.rotation\",\"$S.shank.right.rotation\",\"body.mind.layers.view.down\",\"$B.reading.ends.foot.left.middle\",\"$B.reading.ends.foot.right.middle\",\"$S.foot.left.rotation\",\"$S.foot.right.rotation\""
trials=$(for t in $(awk '{print $1}' .tmp/walk/dash-conditions.txt); do printf '"%s",' $t; done); trials=${trials%,}
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[$trials],\"paths\":[$paths],\"every\":1}}")
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1); [ -n "$p" ] && cp .tmp/hub/man-run-flying-mxrnkelf/$p/trace.json ".tmp/walk/kneefoot-$1-$p.json"
(cd ../auto-rpg-run && git checkout -q -- .)
echo "== kneefoot $1: ${p:-none} $(echo "$out" | cut -c1-200)"
