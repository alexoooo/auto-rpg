# Trace the 9 trials through their stop on the worktree as it stands ($1 names it): the asked pace, the step's phase and the loads.
cd /c/Users/ostro/RustroverProjects/auto-rpg-run && git checkout -q -- . && python ../auto-rpg/.tmp/walk/dbgbrake.py && cd ../auto-rpg || exit 1
B=body.mind.layers.motor.balance
paths="$(cat .tmp/walk/light-paths.txt),\"$B.reading.ends.foot.left.load\",\"$B.reading.ends.foot.right.load\",\"$B.reading.ends.foot.left.middle\",\"$B.reading.ends.foot.right.middle\",\"$B.step.striding\",\"$B.step.underway.phase\",\"$B.step.underway.flown\",\"$B.step.stride\",\"$B.plan.brk\""
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[$(cat .tmp/walk/tc-trials.txt)],\"paths\":[$paths],\"every\":1}}")
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1); f=.tmp/walk/stop-$p.json; cp .tmp/hub/${TASK:-man-run-flying-mxrnkelf}/$p/trace.json $f
echo "== $1: $p $(echo "$out" | grep -o '[0-9]*/[0-9]* passed, [0-9]* down' | head -1) $f"
(cd ../auto-rpg-run && git checkout -q -- .)
