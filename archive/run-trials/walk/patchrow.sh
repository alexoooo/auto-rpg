# Apply the patch command $2 on the worktree, probe the dash, print the hub's pairing against bc9c39967's code. $1 labels it.
cd /c/Users/ostro/RustroverProjects/auto-rpg-run && git checkout -q -- . && { eval "$2" || exit 1; } && npx tsc --noEmit -p . | head -3
cd ../auto-rpg
bash .tmp/walk/run-row.sh "$1" .tmp/walk/run-base-start.json 2>&1 | head -1
p=$(ls -t .tmp/walk/run-probe-*.json | head -1 | grep -o 'probe-[0-9a-f]*' | sed 's/probe-//')
curl -s localhost:5190/probes | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const l=JSON.parse(s);const a=Array.isArray(l)?l:l.probes;const p=a.reverse().find(p=>(p.answer?.look??"").includes(process.argv[1]));const [h,t]=p.answer.said.split("; trial by trial");console.log("   paired:",t?.match(/its cell[^;]*|falls[^;]*|reach2[^;]*|reach3[^;]*|reach4[^;]*|stopSeconds[^;]*/g)?.join("; "))})' $p
(cd ../auto-rpg-run && git checkout -q -- .)
