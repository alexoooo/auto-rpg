# A row traced on all five draws ($1 labels it, $2 its patch run in the trial copy, $3 its name): draw k played as the traced
# draw 0 by its nudge (lone.ts), kept as .tmp/walk/r5-$3-<k>.json; then its stance margins paired per draw with main's.
for K in 0 1 2 3 4; do
  NUDGE="sed -i 's/        at: \[lone.nudge ?? 0, 0, 0\],/        at: [(lone.nudge ?? 0) + $K * 1e-6, 0, 0],/' src/evaluation/lone.ts"
  TASK=man-run-flying-mxrnkelf OUT=r5tmp PATCH="$2 && $NUDGE" TAG="$3-$K" bash .tmp/walk/trace35.sh "$1, draw $K" 2>&1 | tail -1
  f=$(ls -t .tmp/walk/r5tmp-*.json | head -1); mv "$f" ".tmp/walk/r5-$3-$K.json"
done
node .tmp/walk/stance5.cjs ${BASE:-main} "$3"
