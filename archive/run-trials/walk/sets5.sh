# A row played on draw sets 0..4 ($1 label, $2 patch in the trial copy), each paired against the base drills $3..$7. Set K starts
# its draws K·5e-6 m further along x: a cell's own draws are 1e-6 apart, so the sets play 25 distinct starts.
LABEL=$1; PATCH=$2; shift 2; BASES=("$@")
for K in 0 1 2 3 4; do
  NUDGE="sed -i 's/        at: \[lone.nudge ?? 0, 0, 0\],/        at: [(lone.nudge ?? 0) + $K * 5e-6, 0, 0],/' src/evaluation/lone.ts"
  if [ $K = 0 ]; then N=true; else N="$NUDGE"; fi
  bash .tmp/walk/replay.sh "$LABEL, set $K" "$PATCH && $N" >/dev/null 2>&1
  p=$(curl -s localhost:5190/probes | grep -o 'man-run-flying-mxrnkelf/probe-[0-9a-f]*' | tail -1 | cut -d- -f5)
  echo "set $K $p"; node .tmp/walk/drillmeans.cjs $p | tail -1
  M=${M:-falls,stopDown,stopSlow,stopSeconds,reach2,reach3} node .tmp/walk/pairmain.cjs $p ${BASES[$K]}
done
