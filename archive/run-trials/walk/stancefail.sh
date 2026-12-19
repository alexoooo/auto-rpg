# The (b) stack's set-0 start, traced on two trials whose start fell, the trial copy's draws moved by $K·1e-6 m (draw K traced first).
K=${K:-0}
cd /c/Users/ostro/RustroverProjects/auto-rpg-run || exit 1
git checkout -q -- . || exit 1
python ../auto-rpg/.tmp/walk/learnedframe.py && python ../auto-rpg/.tmp/walk/walkcarry.py && python ../auto-rpg/.tmp/walk/pacebody-traced.py 0.0049 && git apply ../auto-rpg-land25.patch || exit 1
[ $K = 0 ] || sed -i "s/        at: \[lone.nudge ?? 0, 0, 0\],/        at: [(lone.nudge ?? 0) + $K * 1e-6, 0, 0],/" src/evaluation/lone.ts
npx tsc --noEmit -p . | head -3
cd ../auto-rpg
paths='"body.mind.layers.motor.balance.reading.centre","body.mind.layers.motor.balance.reading.velocity","body.mind.layers.motor.balance.plan.at","body.mind.layers.motor.balance.plan.velocity","body.mind.layers.motor.balance.plan.missed","body.mind.layers.motor.balance.plan.push.on","body.mind.layers.motor.balance.plan.push.force","body.mind.layers.motor.balance.plan.rest","body.mind.layers.motor.balance.plan.reach","body.mind.layers.motor.balance.step.underway.phase","body.mind.layers.motor.balance.step.underway.swing.foot","body.mind.layers.motor.balance.step.underway.swing.to","body.mind.layers.motor.balance.reading.ends.foot.right.touching","body.mind.layers.motor.balance.reading.ends.foot.right.load","body.mind.layers.motor.balance.reading.ends.foot.right.middle","body.mind.layers.motor.balance.reading.ends.foot.right.asked.force","body.mind.layers.motor.balance.reading.ends.foot.right.asked.moment","body.mind.layers.motor.balance.reading.ends.foot.left.touching","body.mind.layers.motor.balance.reading.ends.foot.left.middle","body.mind.layers.view.segments.thigh.right.rotation","body.mind.layers.view.segments.shank.right.rotation","body.mind.layers.view.segments.foot.right.rotation","body.mind.layers.view.segments.lowerTrunk.rotation","body.mind.layers.view.segments.lowerTrunk.position","body.mind.layers.view.down"'
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[\"e4151cda\",\"525f7cac\"],\"paths\":[$paths],\"every\":1}}")
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1); [ -n "$p" ] && cp .tmp/hub/man-run-flying-mxrnkelf/$p/trace.json ".tmp/walk/stance-k$K-$p.json"
(cd ../auto-rpg-run && git checkout -q -- .)
echo "== startfall k$K: ${p:-none} $(echo "$out" | cut -c1-200)"
