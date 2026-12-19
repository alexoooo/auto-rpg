# The build's late gust falls in set 4: each of set 4's starts (20..24e-6 m) played as the traced draw, then main at the start
# that fell. Traces kept as .tmp/walk/late-<code>-<start>.json.
N() { echo "sed -i 's/        at: \[lone.nudge ?? 0, 0, 0\],/        at: [(lone.nudge ?? 0) + $1 * 1e-6, 0, 0],/' src/evaluation/lone.ts"; }
for S in 20 21 22 23 24; do
  TRIALS=.tmp/walk/trials-late.txt OUT=late-tmp PATCH="git apply ../auto-rpg/.tmp/lean/land25.patch && $(N $S)" TAG="late-b-$S" \
    bash .tmp/walk/trace35.sh "land25 late, start $S" 2>&1 | tail -1
  f=$(ls -t .tmp/walk/late-tmp-*.json | head -1); mv "$f" ".tmp/walk/late-b-$S.json"
  node -e 'const A=require("./.tmp/walk/late-b-'$S'.json");for(const [id,t] of Object.entries(A)){const i=t.paths.indexOf("body.mind.layers.view.down")+1;const r=t.rows.find(r=>r[i]===true||r[i]>0);console.log("'$S'",id,r?"down at "+r[0]:"stands")}'
done
