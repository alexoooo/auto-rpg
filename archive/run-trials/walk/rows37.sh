cd /c/Users/ostro/RustroverProjects/auto-rpg
F="python ../auto-rpg/.tmp/walk/holdearly3.py 0.5 && K=0.01 python ../auto-rpg/.tmp/walk/speedspring.py"
bash .tmp/walk/replay.sh "fast row on 85d51fb22" "$F"
curl -s localhost:5190/probes | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const l=JSON.parse(s);const a=Array.isArray(l)?l:l.probes;const p=a[a.length-1];const [h,t]=p.answer.said.split("; trial by trial");console.log("   head: "+(h.match(/reach[0-9]+ [-0-9.]+|covered\d [-0-9.]+|feet falls [0-9.]+|stopSlow [0-9.]+/g)??[]).join(", "));console.log("   "+(t.match(/reach36 [^;]*|reach4 [^;]*|covered\d [^;]*/g)??[]).join("; "))})'
bash .tmp/walk/replay.sh "hold half alone on 85d51fb22" "python ../auto-rpg/.tmp/walk/holdearly3.py 0.5"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
