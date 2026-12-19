# Apply running80, the variant command $2 (sed or python, run in the worktree), the debug readings, trace the 9 trials and
# print the chosen-and-given vertical force and the spine's saturation. $1 names it.
cd /c/Users/ostro/RustroverProjects/auto-rpg-run || exit 1
git checkout -q -- . || exit 1
[ -n "$2" ] && { eval "$2" || exit 1; }
python ../auto-rpg/.tmp/walk/dbgask.py && python ../auto-rpg/.tmp/walk/dbgcop.py && python ../auto-rpg/.tmp/walk/dbgspine.py && python ../auto-rpg/.tmp/walk/dbgspine2.py && python ../auto-rpg/.tmp/walk/kneestr.py && python ../auto-rpg/.tmp/walk/dbghip.py && python ../auto-rpg/.tmp/walk/dbgL.py && python ../auto-rpg/.tmp/walk/dbgL3.py && python ../auto-rpg/.tmp/walk/dbgyaw.py && python ../auto-rpg/.tmp/walk/dbgW.py && python ../auto-rpg/.tmp/walk/dbgend.py && python ../auto-rpg/.tmp/walk/dbghold.py && python ../auto-rpg/.tmp/walk/dbgshare.py && python ../auto-rpg/.tmp/walk/dbgstop.py && python ../auto-rpg/.tmp/walk/dbgend2.py && python ../auto-rpg/.tmp/walk/dbgswinghip.py || exit 1
npx tsc --noEmit -p . 2>&1 | head -3
cd ../auto-rpg
B=body.mind.layers.motor.balance
paths="$(cat .tmp/walk/light-paths.txt),\"$B.reading.ends.foot.left.load\",\"$B.reading.ends.foot.right.load\",\"$B.reading.ends.foot.left.middle\",\"$B.reading.ends.foot.right.middle\",\"$B.reading.shortfall.cop\",\"$B.plan.dbg\",\"$B.plan.spine\",\"$B.plan.knee\",\"$B.plan.hip\",\"$B.plan.groups\",\"$B.plan.lean\",\"$B.plan.end\",\"$B.plan.hold\",\"$B.plan.yaw\",\"$B.plan.W\",\"$B.plan.arm\",\"$B.reading.groups\",\"$B.plan.share\",\"$B.plan.run\",\"$B.plan.owed\",\"$B.plan.ended\",\"$B.plan.legs\",\"body.mind.layers.view.segments.middleTrunk\",\"body.mind.layers.view.segments.upperTrunk\",\"body.mind.layers.view.segments.head\""
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[$(cat .tmp/walk/tc-trials.txt)],\"paths\":[$paths],\"every\":1}}")
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1); f=.tmp/walk/diag-$p.json; cp .tmp/hub/${TASK:-man-run-flying-mxrnkelf}/$p/trace.json $f
(cd ../auto-rpg-run && git checkout -q -- .)
echo "== $1: $p $(echo "$out" | grep -o '[0-9]*/[0-9]* passed, [0-9]* down' | head -1)"
node .tmp/walk/chosen.cjs $f | sed -n 1,6p
node .tmp/walk/spine.cjs $f
