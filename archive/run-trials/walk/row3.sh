# $1 name, $2 hand back speed (0: as main); probes the worktree; pairs against main's probe
cd /c/Users/ostro/RustroverProjects/auto-rpg-run && git checkout -q -- src/skills/locomotion/run/run/run.ts
if [ "$2" != 0 ]; then python - "$2" <<'PY'
import io,sys
p='src/skills/locomotion/run/run/run.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="stepBrake: brakes.stepBrake ?? 0, settled }"; assert s.count(a)==1
s=s.replace(a,"stepBrake: Math.max(brakes.stepBrake ?? 0, "+sys.argv[1]+"), settled }")
io.open(p,'w',encoding='utf8',newline='').write(s)
PY
fi
cd /c/Users/ostro/RustroverProjects/auto-rpg
out=$(bash .tmp/walk/probe-wait.sh '{"to":"its cell","tree":"../auto-rpg-run"}'); p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1)
f=$(node -e '
const l=require("./.tmp/hub/man-run-balance-mxp5uul1/'$p'/look.json"); const r=Object.values(l.rungs)[0]; const fs=Object.values(r.feet);
const st=fs.filter(x=>x.stopSeconds!=null).map(x=>x.stopSeconds);
console.log(`down ${fs.filter(x=>x.falls>0).length} stood ${st.length} within1.5 ${st.filter(s=>s<=1.5).length} within2 ${st.filter(s=>s<=2).length} stop ${(st.reduce((a,b)=>a+b,0)/st.length).toFixed(3)}`)')
pass=$(echo "$out" | grep -o '[0-9]*/32 passed' | head -1)
pr=$(node .tmp/walk/pair.cjs probe-5d22b2b77b7b $p | grep -E "stopSeconds|twist" | tr -s ' ' | tr '\n' ';')
echo "$1 | $f | $pass | $pr | $p" | tee -a .tmp/walk/back-rows.txt
