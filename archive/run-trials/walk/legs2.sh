# Main's dash with $PATCH run in the trial copy, its first draw traced: the run's state under the learned run beside the order.
cd /c/Users/ostro/RustroverProjects/auto-rpg-run || exit 1
git checkout -q -- . || exit 1
{ eval "${PATCH:-true}"; } || exit 1
cd ../auto-rpg
B=body.mind.layers.motor.balance; M=body.mind.skills.legs.legs.gaits.2.motion
paths="\"$B.reading.centre\",\"$B.reading.velocity\",\"$B.step.striding\",\"body.mind.layers.view.segments.lowerTrunk\",\"body.mind.asked.face\",\"script.orders.move\",\"$M.runMotion.heading\",\"$M.runMotion.running\",\"$M.runMotion.face\",\"$M.runMotion.pace\",\"body.mind.skills.legs.legs.gaits.2.inference.action.12\",\"body.mind.skills.legs.legs.gaits.2.inference.action.13\",\"body.mind.skills.legs.legs.gaits.2.inference.travel\""
trials=$(for t in $(cat .tmp/walk/trials.txt); do printf '"%s",' $t; done); trials=${trials%,}
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[$trials],\"paths\":[$paths],\"every\":1}}")
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1); [ -n "$p" ] && cp .tmp/hub/man-run-flying-mxrnkelf/$p/trace.json ".tmp/walk/${OUT:-lr}-$p.json"
(cd ../auto-rpg-run && git checkout -q -- .)
echo "== ${OUT:-lr}: ${p:-none} $(echo "$out" | cut -c1-300)"
