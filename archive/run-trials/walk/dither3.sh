# dither3.sh <tree>...: each tree's paces at 0.007, 0.00701, 0.00699, one probe at a time, a play kept only where the hub's line names the tree and did not fail.
for w in "$@"; do for d in .007 .00701 .00699; do
  [ -f .tmp/walk/reps/$w-$d.json ] && continue; [ $d = .007 ] && [ -f .tmp/walk/reps/$w-1.json ] && continue
  T=man-balance-feet-mxkcymzr; case $w in pps|ptr|pupt|pcl|pcand|prule|pfight|prule2|prule3|plift|pliftr) T=man-balance-push-mxmiut2u;; esac
  sed -i "/^  square:/s/lower: \.00[0-9]* }/lower: $d }/" .tmp/walk/$w/src/skills/locomotion/shared/locomotion.ts
  bash .tmp/walk/probe3.sh $T .tmp/walk/rep-$w.json $w > .tmp/walk/reps/$w-$d.log 2>&1
  sed -i "/^  square:/s/lower: \.00[0-9]* }/lower: .007 }/" .tmp/walk/$w/src/skills/locomotion/shared/locomotion.ts
  if grep -q failed .tmp/walk/reps/$w-$d.log; then echo "$w $d FAILED"; continue; fi
  cp $(tail -1 .tmp/walk/reps/$w-$d.log)look.json .tmp/walk/reps/$w-$d.json; echo "$w $d $(grep -o '[0-9]* down' .tmp/walk/reps/$w-$d.log | head -1)"
done; done
