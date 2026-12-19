# Probe the worktree's cell with a 4-trial every-tick trace; print the dash's readings, flight's share and each trial's first strides.
B=body.mind.layers.motor.balance; R=$B.reading.ends
s=$(curl -s -X POST localhost:5190/tasks/man-run-balance-mxp5uul1/probes -H 'content-type: application/json' -d "{\"by\":\"worker\",\"probes\":[{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\"},{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[\"56602890\",\"90444483\",\"3a2c2445\",\"7795aecf\"],\"paths\":[\"$B.step.underway.phase\",\"$B.step.underway.swing.foot\",\"$B.step.underway.time\",\"$B.step.underway.swing.seconds\",\"$B.step.underway.swing.flight\",\"$B.step.underway.flown\",\"$R.foot.left.middle\",\"$R.foot.left.touching\",\"$R.foot.right.middle\",\"$R.foot.right.touching\",\"$B.reading.velocity\",\"$B.reading.centre\",\"$B.step.underway.swing.to\",\"$B.step.underway.whose\"],\"every\":1}}]}" | grep -oE '"since":"[^"]*"' | head -1 | cut -d'"' -f4)
sleep 60
for i in $(seq 1 60); do n=$(curl -s localhost:5190/probes | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const a=JSON.parse(s).filter(p=>p.task==="man-run-balance-mxp5uul1"&&p.since>=process.argv[1]);console.log(a.length>=2&&a.every(p=>p.answer)?"done":"wait")})' "$s"); [ "$n" = done ] && break; sleep 15; done
curl -s localhost:5190/probes | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{for(const p of JSON.parse(s).filter(p=>p.task==="man-run-balance-mxp5uul1"&&p.since>=process.argv[1]))console.log(p.answer.look)})' "$s" > .tmp/walk/last-probes.txt
d=$(head -1 .tmp/walk/last-probes.txt); t=$(tail -1 .tmp/walk/last-probes.txt)
node .tmp/walk/dash-read.mjs $d/look.json | grep -E "^reach2|^reach3|fellIn|^ownStubs|^stubs|^falls|^covered3" | cut -c1-100
node .tmp/walk/flight-share.mjs $t/trace.json
node .tmp/walk/stride-read.mjs $t/trace.json ${1:-3}
