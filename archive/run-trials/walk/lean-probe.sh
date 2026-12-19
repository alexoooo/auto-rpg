# Probe the worktree's dash, tracing two trials' trunk (root rotation, lumbar) and speed every 2 ticks; prints the summary and the look dir.
V=body.mind.layers.view.angles; G=body.mind.skills.legs.legs.gaits.2.motion; B=body.mind.layers.motor.balance
cd /c/Users/ostro/RustroverProjects/auto-rpg-run && npm run check >/dev/null 2>&1 || { echo "check failed"; exit 1; }
cd /c/Users/ostro/RustroverProjects/auto-rpg
body="{\"by\":\"worker\",\"probes\":[{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[\"56602890\",\"90444483\"],\"paths\":[\"body.mind.layers.view.root.rotation\",\"$V.lumbar flexion\",\"$G.runMotion.running\",\"$B.reading.velocity\",\"$B.plan.velocity\"],\"every\":2}}]}"
s=$(curl -s -X POST localhost:5190/tasks/man-run-balance-mxp5uul1/probes -H 'content-type: application/json' -d "$body" | grep -oE '"since":"[^"]*"' | head -1 | cut -d'"' -f4)
for i in $(seq 1 160); do n=$(curl -s localhost:5190/probes | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const a=JSON.parse(s).filter(p=>p.task==="man-run-balance-mxp5uul1"&&p.since>=process.argv[1]);console.log(a.length&&a.every(p=>p.answer)?a.at(-1).answer.look:"wait")})' "$s"); [ "$n" != wait ] && break; sleep 15; done
echo "$n"
curl -s localhost:5190/probes | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const a=JSON.parse(s).filter(p=>p.task==="man-run-balance-mxp5uul1").at(-1).answer.said;console.log(a.match(/^[^;]*/)[0]);for(const k of ["falls","stubs","twist","stopSeconds","reach2","reach4","covered1","covered3"]){const r=a.match(new RegExp("(?:; |, )"+k+" (-?[0-9.]+)"));console.log(k,r?r[1]:"")};console.log((a.split("its baseline,")[1]||"").split(";")[0]);for(const x of a.split(/; /)) if(/(better|worse)$/.test(x)) console.log("  ",x.slice(0,90))})'
