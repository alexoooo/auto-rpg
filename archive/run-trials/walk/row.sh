# $1 name, $2 the catch setting ("" for none); probes the worktree as it stands with it; prints the row
cd /c/Users/ostro/RustroverProjects/auto-rpg-run && git checkout -q -- src/skills/locomotion/run/index.ts
[ -n "$2" ] && sed -i "s/fallsToStart: true, holdsHeading: true, /fallsToStart: true, holdsHeading: true, catch: $2, /" src/skills/locomotion/run/index.ts
cd /c/Users/ostro/RustroverProjects/auto-rpg
out=$(bash .tmp/walk/probe-wait.sh '{"to":"its cell","tree":"../auto-rpg-run"}'); p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1)
f=$(node -e '
const l=require("./.tmp/hub/man-run-balance-mxp5uul1/'$p'/look.json"); const r=Object.values(l.rungs)[0]; const fs=Object.values(r.feet);
const st=fs.filter(x=>x.stopSeconds!=null).map(x=>x.stopSeconds); const tw=fs.map(x=>x.twist).filter(x=>x!=null).sort((a,b)=>a-b);
console.log(`down ${fs.filter(x=>x.falls>0).length} stood ${st.length} within1.5 ${st.filter(s=>s<=1.5).length} within2 ${st.filter(s=>s<=2).length} stop ${(st.reduce((a,b)=>a+b,0)/st.length).toFixed(3)} reach4 ${(fs.map(x=>x.reach4).filter(x=>x!=null).reduce((a,b,_,A)=>a+b/A.length,0)).toFixed(3)} twist max ${tw.at(-1)}`)')
echo "$1 | $f | $p" | tee -a .tmp/walk/lever-rows.txt
