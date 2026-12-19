# ahead3.sh <tree>...: each tree's own cell (ahead) at 0.007, 0.00701, 0.00699, one probe at a time.
for w in "$@"; do for d in .007 .00701 .00699; do
  [ -f .tmp/walk/reps-ahead/$w-$d.json ] && continue
  sed -i "/^  square:/s/lower: \.00[0-9]* }/lower: $d }/" .tmp/walk/$w/src/skills/locomotion/shared/locomotion.ts
  bash .tmp/walk/probe3.sh man-balance-push-mxmiut2u .tmp/walk/rep-$w-ahead.json $w > .tmp/walk/reps-ahead/$w-$d.log 2>&1
  sed -i "/^  square:/s/lower: \.00[0-9]* }/lower: .007 }/" .tmp/walk/$w/src/skills/locomotion/shared/locomotion.ts
  if grep -q failed .tmp/walk/reps-ahead/$w-$d.log; then echo "$w $d FAILED"; continue; fi
  cp $(tail -1 .tmp/walk/reps-ahead/$w-$d.log)look.json .tmp/walk/reps-ahead/$w-$d.json; echo "$w $d $(grep -o '[0-9]* down' .tmp/walk/reps-ahead/$w-$d.log | head -1)"
done; done
