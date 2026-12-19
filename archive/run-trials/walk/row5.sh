# $1 name, $2 the BALANCE_CYCLE keys to add; probes the worktree with a trace of 7795aecf; pairs against main's probe
cp .tmp/walk/index-base.ts ../auto-rpg-run/src/skills/locomotion/run/index.ts
sed -i "145s/cv: 0.15 };/cv: 0.15, $2 };/" ../auto-rpg-run/src/skills/locomotion/run/index.ts
grep -c "$2" ../auto-rpg-run/src/skills/locomotion/run/index.ts >/dev/null || { echo "not applied"; exit 1; }
R=body.mind.skills.legs.legs.gaits.2.motion
paths="\"$R.run.lean\",\"body.mind.layers.view.segments.foot.left.position\",\"body.mind.layers.view.segments.foot.right.position\",\"$R.run.pace\",\"$R.runMotion.running\",\"body.mind.layers.view.root.rotation\",\"body.mind.layers.motor.balance.reading.velocity\",\"body.mind.layers.motor.balance.reading.centre\""
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[\"7795aecf\"],\"paths\":[$paths],\"every\":2}}")
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1)
cp .tmp/hub/man-run-balance-mxp5uul1/$p/trace.json .tmp/walk/trace-$p.json
f=$(node -e '
const f=Object.values(require("./.tmp/hub/man-run-balance-mxp5uul1/'$p'/look.json").rungs)[0].feet;
console.log("down", Object.values(f).filter(x=>x.falls>0).length, "fell:", Object.entries(f).filter(([,x])=>x.falls>0).map(([n,x])=>n+" "+x.fellIn+"@"+x.fallen?.[0]).join(","))')
pr=$(node .tmp/walk/pair.cjs probe-b5ef5ac797ac $p falls,stopSeconds,reach2,reach3,reach4,covered1,covered2,covered3,twist | tr -s ' ' | tr '\n' ';')
tr=$(node .tmp/walk/pitch-read.cjs C:/Users/ostro/RustroverProjects/auto-rpg/.tmp/walk/trace-$p.json)
echo "$1 | $f | $pr | $tr | $p" | tee -a .tmp/walk/ramp-rows.txt
