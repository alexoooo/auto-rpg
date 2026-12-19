# $1 name, $2 the probe to pair against; probes the worktree as it stands
cd /c/Users/ostro/RustroverProjects/auto-rpg
out=$(bash .tmp/walk/probe-wait.sh '{"to":"its cell","tree":"../auto-rpg-run"}'); p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1)
f=$(node -e '
const l=require("./.tmp/hub/man-run-balance-mxp5uul1/'$p'/look.json"); const r=Object.values(l.rungs)[0]; const fs=Object.values(r.feet);
const st=fs.filter(x=>x.stopSeconds!=null).map(x=>x.stopSeconds);
console.log(`down ${fs.filter(x=>x.falls>0).length} stood ${st.length} stop ${(st.reduce((a,b)=>a+b,0)/st.length).toFixed(3)}`)')
pass=$(echo "$out" | grep -o '[0-9]*/32 passed' | head -1)
pr=$(node .tmp/walk/pair.cjs $2 $p stopSeconds,falls,twist,firstLift,reach2,stopSteps,stopSteps,stopSteps,stopSteps,reach3,reach4,covered1,covered2,covered3 | grep -E "stopSeconds|twist|reach2|reach3 |reach4|covered1|covered2|covered3|firstLift|falls" | tr -s ' ' | tr '\n' ';')
echo "$1 | $f | $pass | $pr | $p" | tee -a .tmp/walk/start-rows.txt
