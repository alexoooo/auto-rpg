cd /c/Users/ostro/RustroverProjects/auto-rpg
for i in $(seq 1 40); do r=$(curl -s "localhost:5190/tasks/man-run-flying-mxrnkelf?wait=100" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const t=JSON.parse(s);console.log(t.step)})'); [ "$r" = measure ] || break; done
curl -s "localhost:5190/tasks/man-run-flying-mxrnkelf?full" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const t=JSON.parse(s);const x=t.facts.filter(f=>f.type==="measured").slice(-1)[0];console.log("baseline",x.commit.slice(0,9),x.trials,x.down,Object.entries(x.feet).filter(([k])=>/^stop|falls|reach/.test(k)).map(([k,v])=>k+" "+(v?v.mean+"±"+v.se+" n"+v.n:"-")).join(", "))})'
F="python ../auto-rpg/.tmp/walk/holdearly.py 0.5 && K=0.01 python ../auto-rpg/.tmp/walk/speedspring.py"
bash .tmp/walk/replay.sh "fast row: hold half + spring 0.01" "$F"
bash .tmp/walk/replay.sh "fast row, the hold's height blended from the swing's" "python ../auto-rpg/.tmp/walk/holdblend.py 0.5 && K=0.01 python ../auto-rpg/.tmp/walk/speedspring.py"
bash .tmp/walk/replay.sh "fast row, the swing's height kept to take-off" "python ../auto-rpg/.tmp/walk/holdearly2.py 0.5 && K=0.01 python ../auto-rpg/.tmp/walk/speedspring.py"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
