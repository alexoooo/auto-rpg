# Held while .tmp/walk/PAUSE exists, so a commit lands between probes, never during one.
while [ -f /c/Users/ostro/RustroverProjects/auto-rpg/.tmp/walk/PAUSE ]; do sleep 15; done
# Replay a change on the run task over the dash's draws: $1 labels it, $2 the patch command run in the worktree.
cd /c/Users/ostro/RustroverProjects/auto-rpg-run && git checkout -q -- . && { eval "$2" || exit 1; } && npx tsc --noEmit -p . | head -3
cd ../auto-rpg
bash .tmp/walk/cellprobe.sh man-run-flying-mxrnkelf "$1" | grep -v '^{"probes"' | sed 's/; feet falls[^;]*//' | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{for(const l of s.split("\n")){if(l.includes("paired:"))console.log("   paired: "+(l.match(/its cell[^;]*|falls [^;]*|reach2 [^;]*|reach3 [^;]*|reach36 [^;]*|reach4 [^;]*|stopSeconds [^;]*|stopLost [^;]*|stopSlow [^;]*|stopNever [^;]*|stopDown [^;]*|stopSpeed [^;]*|stopLost [^;]*|stubs [^;]*|ownStubs [^;]*|lift [^;]*/g)??[]).join("; "));else if(l.trim())console.log(l.slice(0,220))}})'
(cd ../auto-rpg-run && git checkout -q -- .)
