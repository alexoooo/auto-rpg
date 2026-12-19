# One draw set K ($1) of a row ($2 label, $3 patch), paired against base drill $4.
K=$1; LABEL=$2; PATCH=$3; BASE=$4
NUDGE="sed -i 's/        at: \[lone.nudge ?? 0, 0, 0\],/        at: [(lone.nudge ?? 0) + $K * 5e-6, 0, 0],/' src/evaluation/lone.ts"
if [ $K = 0 ]; then N=true; else N="$NUDGE"; fi
bash .tmp/walk/replay.sh "$LABEL, set $K" "$PATCH && $N" >/dev/null 2>&1
p=$(curl -s localhost:5190/probes | grep -o 'man-run-flying-mxrnkelf/probe-[0-9a-f]*' | tail -1 | cut -d- -f5)
echo "set $K $p"; node .tmp/walk/drillmeans.cjs $p | tail -1
M=${M:-falls,stopDown,stopSlow,stopSeconds,reach2,reach3} node .tmp/walk/pairmain.cjs $p $BASE
