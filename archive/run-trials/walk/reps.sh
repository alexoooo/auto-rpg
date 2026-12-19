# Play each tree's paces again, untraced, copying each look: reps.sh <from-rep> <to-rep> <tree>...
a=$1; b=$2; shift 2
for n in $(seq $a $b); do for w in "$@"; do
  T=man-balance-feet-mxkcymzr; S=.tmp/walk/probefeet.sh; [ $w = pps ] && { T=man-balance-push-mxmiut2u; S=.tmp/walk/probejson.sh; }
  bash $S $T .tmp/walk/rep-$w.json > .tmp/walk/reps/$w-$n.log 2>&1
  D=$(tail -1 .tmp/walk/reps/$w-$n.log); cp ${D}look.json .tmp/walk/reps/$w-$n.json; echo "$w $n $(grep -o '[0-9]* down' .tmp/walk/reps/$w-$n.log | head -1)"
done; done
