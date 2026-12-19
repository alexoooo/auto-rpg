# Main's dash, its first draw traced with the legs' own heading and pace beside the asked face, trunk, centre and velocity.
cd /c/Users/ostro/RustroverProjects/auto-rpg-run || exit 1
git checkout -q -- . || exit 1
cd ../auto-rpg
B=body.mind.layers.motor.balance; G=body.mind.skills.legs.legs.gaits
G2=body.mind.skills.legs.legs.gaits.2; paths="\"$B.reading.centre\",\"$B.reading.velocity\",\"$B.step.striding\",\"body.mind.layers.view.segments.lowerTrunk\",\"body.mind.asked.face\",\"body.mind.asked.move\",\"script.orders.move\",\"$G2.runMotion.heading\",\"$G2.runMotion.face\",\"$G2.runMotion.spin\",\"$G2.runMotion.pace\",\"$G2.runMotion.running\",\"$G2.run.heading\",\"$G2.legs.heading\",\"$G2.legs.pace\""
trials=$(for t in $(cat .tmp/walk/trials.txt); do printf '"%s",' $t; done); trials=${trials%,}
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[$trials],\"paths\":[$paths],\"every\":1}}")
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1); [ -n "$p" ] && cp .tmp/hub/man-run-flying-mxrnkelf/$p/trace.json ".tmp/walk/run-heading-$p.json"
echo "== run heading: ${p:-none} $(echo "$out" | cut -c1-300)"
