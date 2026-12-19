# $1 name, $2 recoveryLever, $3 catch setting or "", $4 hand back speed
cd /c/Users/ostro/RustroverProjects/auto-rpg-run && cp /c/Users/ostro/RustroverProjects/auto-rpg/.tmp/walk/index-hold.ts src/skills/locomotion/run/index.ts
sed -i "s/recoveryLever: 0.6, /recoveryLever: $2, ${3:+catch: $3, }/" src/skills/locomotion/run/index.ts
sed -i "s/^const PROBE_BACK = .*;/const PROBE_BACK = $4;/" src/skills/locomotion/run/run/run.ts
cd /c/Users/ostro/RustroverProjects/auto-rpg
out=$(bash .tmp/walk/probe-wait.sh '{"to":"its cell","tree":"../auto-rpg-run"}'); p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1)
f=$(node -e '
const l=require("./.tmp/hub/man-run-balance-mxp5uul1/'$p'/look.json"); const r=Object.values(l.rungs)[0]; const fs=Object.values(r.feet);
const st=fs.filter(x=>x.stopSeconds!=null).map(x=>x.stopSeconds);
const m=k=>{const v=fs.map(x=>x[k]).filter(x=>x!=null);return (v.reduce((a,b)=>a+b,0)/v.length).toFixed(2)}; console.log(`down ${fs.filter(x=>x.falls>0).length} stood ${st.length} within1.5 ${st.filter(s=>s<=1.5).length} within2 ${st.filter(s=>s<=2).length} stop ${(st.reduce((a,b)=>a+b,0)/st.length).toFixed(3)} stopSteps ${m("stopSteps")} twist ${m("twist")}`)')
tt=$(tail -1 .tmp/walk/hub.log | grep -o "stopSeconds [+-][^;]*" | head -1)
echo "$1 | $f | $tt | $p" | tee -a .tmp/walk/combo-rows.txt
