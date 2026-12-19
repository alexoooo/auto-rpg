# Probe push on ahead and paces at each slack in the step's price (the tree's probe-only SLACK): slack.sh <slack>...
T=man-balance-push-mxmiut2u; D=.tmp/hub/$T
for x in "$@"; do
  sed -i "s/^const SLACK = .*;/const SLACK = $x;/" .tmp/walk/pway2/src/control/balance/step.ts
  echo "##### slack $x"
  bash .tmp/walk/probecell.sh $T .tmp/walk/pway2 > /dev/null 2>&1; f=$(ls -t $D/drill-[0-9a-f]* | head -1); echo "ahead $f"; node .tmp/walk/bypace.mjs $f | cut -c1-260
  bash .tmp/walk/probecell.sh $T .tmp/walk/pway2 paces > /dev/null 2>&1; f=$(ls -t $D/drill-paces-* | head -1); echo "paces $f"; node .tmp/walk/bypace.mjs $f | cut -c1-260
done
