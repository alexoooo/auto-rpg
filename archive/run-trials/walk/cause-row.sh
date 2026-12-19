# $1 label: probes the worktree as it stands on the dash, tracing the stride's fallen trials; pairs it with the stride as landed (probe-2fadc8dd64b0)
B=body.mind.layers.motor.balance; V=body.mind.layers.view
paths="\"$B.step.striding\",\"$B.reading.reached\",\"$B.step.underway.swing.to\",\"$B.step.underway.swing.capture\",\"$B.step.underway.swing.seconds\",\"$V.root.rotation\",\"$B.reading.centre\",\"$B.reading.velocity\",\"$B.pace\",\"$B.step.underway\",\"$B.step.underway.flown\",\"$B.step.underway.phase\",\"$V.segments.foot.left.position\",\"$V.segments.foot.right.position\""
(cd ../auto-rpg-run && echo "  $(git diff --stat | tail -1)"; npx tsc --noEmit -p . 2>&1 | head -3)
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[\"7795aecf\",\"f7e948b2\",\"dfa1796f\",\"${TRIAL4:-b5aa}\"],\"paths\":[$paths],\"every\":1}}")
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1); echo "$1 $p $(echo "$out" | grep -o '[0-9]*/32 passed, [0-9]* down' | head -1)"
cp .tmp/hub/man-run-balance-mxp5uul1/$p/trace.json ".tmp/walk/trace-$p.json" 2>/dev/null
node .tmp/walk/pair.cjs probe-2fadc8dd64b0 $p falls,reach2,covered1,covered2,covered3,stopSeconds | tail -6
node -e 'const f=Object.values(require("./.tmp/hub/man-run-balance-mxp5uul1/"+process.argv[1]+"/look.json").rungs)[0].feet; console.log("fell:", Object.entries(f).filter(([,x])=>x.falls>0).map(([n,x])=>n.slice(0,8)+" "+x.fellIn+"@"+x.fallen?.[0]).join(", "))' $p
for k in $(node -e 'console.log(Object.keys(require("./.tmp/walk/trace-'$p'.json")).join(" "))'); do
  node .tmp/walk/cause-read.cjs .tmp/walk/trace-$p.json $k 2 7 | awk -v k=$k '{p+=$(NF-2); n++; if($3+0>m)m=$3} END {print k, "pitch 2-7 s", p/n, "top v", m}'
done
