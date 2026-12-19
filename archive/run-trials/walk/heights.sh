# The walk's asked height probed: each tree on push's ahead, paces, balance, then feet's balance, ahead, paces. heights.sh <tree>...
P=man-balance-push-mxmiut2u; F=man-balance-feet-mxkcymzr
for t in "$@"; do
  for c in "" paces balance; do bash .tmp/walk/probecell.sh $P $t $c 2>&1 | tail -2 | cut -c1-400; f=$(ls -t .tmp/hub/$P/drill-* | head -1); echo "$f"; node .tmp/walk/bypace.mjs $f | cut -c1-260; done
  for c in "" ahead paces; do bash .tmp/walk/probecell.sh $F $t $c 2>&1 | tail -2 | cut -c1-400; f=$(ls -t .tmp/hub/$F/drill-* | head -1); echo "$f"; node .tmp/walk/bypace.mjs $f | cut -c1-260; done
done
