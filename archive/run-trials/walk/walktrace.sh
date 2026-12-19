# Trace the walk task's cell on the worktree with the within fix and $2 (a patch command run there); $1 labels it.
cd /c/Users/ostro/RustroverProjects/auto-rpg-run || exit 1
git checkout -q -- . && git apply ../auto-rpg/.tmp/walk/within.patch || exit 1
[ -n "$2" ] && { eval "$2" || exit 1; }
npx tsc --noEmit -p . 2>&1 | head -3
cd ../auto-rpg
B=body.mind.layers.motor.balance
paths="\"$B.reading.centre\",\"$B.reading.velocity\",\"$B.reading.ends.foot.left.load\",\"$B.reading.ends.foot.right.load\",\"$B.reading.ends.foot.left.middle\",\"$B.reading.ends.foot.right.middle\",\"$B.step.underway.swing.foot\",\"$B.step.underway.phase\",\"$B.plan.missed\",\"$B.reading.plan\",\"$B.reading.shortfall.cop\"${EXTRA}"
TASK=man-walk-upright-mxn8hfwu
since=$(date -u +%Y-%m-%dT%H:%M:%S)
curl -s -X POST localhost:5190/tasks/$TASK/probes -H "content-type: application/json" -d "{\"by\":\"worker\",\"probes\":[{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\"${CELLJ},\"trace\":{${TRIALS}\"paths\":[$paths],\"every\":1}}]}" > /dev/null
until curl -s localhost:5190/probes | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const l=JSON.parse(s);const a=(Array.isArray(l)?l:l.probes).filter(p=>p.since>=process.argv[1]);process.exit(a.length&&a.every(p=>p.answer)?0:1)})' "$since"; do sleep 10; done
curl -s localhost:5190/probes | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const l=JSON.parse(s);for(const p of (Array.isArray(l)?l:l.probes).filter(p=>p.since>=process.argv[1])){const said=p.answer.said??JSON.stringify(p.answer);const [h,t]=said.split("; trial by trial");console.log("== "+process.argv[2]+": "+(p.answer.look??"")+" "+h.slice(0,160));if(t)console.log("   paired:"+(t.match(/its cell[^;]*|falls[^;]*|stubs[^;]*|ownStubs[^;]*/g)??[]).join("; "))}})' "$since" "$1"
(cd ../auto-rpg-run && git checkout -q -- . && git apply ../auto-rpg/.tmp/walk/within.patch)
