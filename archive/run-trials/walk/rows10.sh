cd /c/Users/ostro/RustroverProjects/auto-rpg
for i in $(seq 1 40); do r=$(curl -s "localhost:5190/tasks/man-run-flying-mxrnkelf?wait=100" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const t=JSON.parse(s);console.log(t.step)})'); [ "$r" = measure ] || break; done
echo "baseline: $(curl -s localhost:5190/tasks/man-run-flying-mxrnkelf | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const t=JSON.parse(s);const m=t.facts.filter(x=>x.type==="measured").slice(-1)[0];console.log(m.commit.slice(0,9),m.trials,m.down,JSON.stringify(m.feet.falls))})')"
for k in 0.005 0.01; do bash .tmp/walk/replay.sh "spring time shorter by $k s a m/s over 2.6" "K=$k python ../auto-rpg/.tmp/walk/speedspring.py"; done
for k in 0.005 0.01; do bash .tmp/walk/replay.sh "hold half + spring shorter by $k over 2.6" "python ../auto-rpg/.tmp/walk/holdearly.py 0.5 && K=$k python ../auto-rpg/.tmp/walk/speedspring.py"; done
bash .tmp/walk/replay.sh "hold half on the heel line" "python ../auto-rpg/.tmp/walk/holdearly.py 0.5"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
