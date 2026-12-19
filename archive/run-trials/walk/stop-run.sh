# Each row: the run's hand-back speed at a stop and the stride's recovery settings, probed on the cell against main.
cd /c/Users/ostro/RustroverProjects/auto-rpg
while IFS=$'\t' read -r name back flags; do
  (cd ../auto-rpg-run && git checkout -q -- src/skills/locomotion/run/index.ts \
    && sed -i "s/^const PROBE_BACK = .*;/const PROBE_BACK = $back;/" src/skills/locomotion/run/run/run.ts \
    && sed -i "s/stride: { ...BALANCE_STEP, fallsToStart: true, /stride: { ...BALANCE_STEP, fallsToStart: true, $flags/" src/skills/locomotion/run/index.ts)
  said=$(bash .tmp/walk/probe-wait.sh '{"to":"its cell","tree":"../auto-rpg-run"}')
  p=$(echo "$said" | grep -o 'probe-[0-9a-f]*' | head -1)
  facts=$(node -e '
const l=require("./.tmp/hub/man-run-balance-mxp5uul1/'$p'/look.json"); const r=Object.values(l.rungs)[0]; const f=Object.values(r.feet);
const st=f.filter(x=>x.stopSeconds!=null).map(x=>x.stopSeconds); const down=f.filter(x=>x.falls>0).length;
const tw=f.map(x=>x.twist).filter(x=>x!=null).sort((a,b)=>a-b);
console.log(`down ${down} stood ${st.length} within1.5 ${st.filter(s=>s<=1.5).length} within2 ${st.filter(s=>s<=2).length} stop ${(st.reduce((a,b)=>a+b,0)/st.length).toFixed(3)} twist median ${tw[tw.length>>1]} max ${tw.at(-1)} settleShort ${Object.values(r.missed).filter(m=>m.includes("stop and settle")).length}`)' 2>&1)
  line=$(grep "probed by worker to its cell in ../auto-rpg-run" .tmp/walk/hub.log | tail -1)
  tbt=$(echo "$line" | grep -o "trial by trial.*" | grep -o "its cell [^;]*\|falls [-+0-9.]* ± [^;]*\|stopSeconds [-+][^;]*\|reach4 [-+][^;]*" | tr '\n' ';')
  echo "$name | $(echo "$said" | grep -o '[0-9]*/32 passed, [0-9]* down' | head -1) | $facts | $tbt | $p" >> .tmp/walk/stop-out.txt
done < .tmp/walk/stop-rows.txt
(cd ../auto-rpg-run && git checkout -q -- src/skills/locomotion/run/index.ts && sed -i "s/^const PROBE_BACK = .*;/const PROBE_BACK = 0;/" src/skills/locomotion/run/run/run.ts)
echo DONE >> .tmp/walk/stop-out.txt
