# Main and land25 on draw sets 1..4 at disjoint starts (set K: K·5e-6 m on), each pair read as it ends.
for K in 1 2 3 4; do
  N="sed -i 's/        at: \[lone.nudge ?? 0, 0, 0\],/        at: [(lone.nudge ?? 0) + $K * 5e-6, 0, 0],/' src/evaluation/lone.ts"
  bash .tmp/walk/replay.sh "main, disjoint set $K" "$N" >/dev/null 2>&1
  m=$(curl -s localhost:5190/probes | grep -o 'man-run-flying-mxrnkelf/probe-[0-9a-f]*' | tail -1 | cut -d- -f5)
  bash .tmp/walk/replay.sh "land25, disjoint set $K" "git apply ../auto-rpg/.tmp/lean/land25.patch && $N" >/dev/null 2>&1
  b=$(curl -s localhost:5190/probes | grep -o 'man-run-flying-mxrnkelf/probe-[0-9a-f]*' | tail -1 | cut -d- -f5)
  echo "set $K main $m land25 $b"
  node .tmp/walk/drillmeans.cjs $m | tail -1; node .tmp/walk/drillmeans.cjs $b | tail -1
  M=falls,stopDown,stopSlow,stopSeconds,reach2,reach3 node .tmp/walk/pairmain.cjs $b $m
done
