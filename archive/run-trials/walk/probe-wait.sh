# Post one probe of the dash ($1: the JSON of its asking, without its by) and print its answer once it ends.
body="{\"by\":\"worker\",\"probes\":[$1]}"
since=$(date -u +%Y-%m-%dT%H:%M:%S)
curl -s -X POST localhost:5190/tasks/${TASK:-man-run-flying-mxrnkelf}/probes -H "content-type: application/json" -d "$body" > /dev/null
until curl -s localhost:5190/probes | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const l=JSON.parse(s);const a=(Array.isArray(l)?l:l.probes).filter(p=>p.since>=process.argv[1]);process.exit(a.length&&a.every(p=>p.answer)?0:1)})' "$since"; do sleep 10; done
curl -s localhost:5190/probes | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const l=JSON.parse(s);for(const p of (Array.isArray(l)?l:l.probes).filter(p=>p.since>=process.argv[1]))console.log(JSON.stringify(p.asked),(p.answer.said??JSON.stringify(p.answer)).split("; trial by trial")[0], p.answer.look??"")})' "$since"
