# dither2.sh <tree>...: play each at 0.007, 0.00701, 0.00699 (skipping a play already saved), then put 0.007 back.
for d in .007 .00701 .00699; do
  for w in "$@"; do
    [ -f .tmp/walk/reps/$w-$d.json ] && continue; [ $d = .007 ] && [ -f .tmp/walk/reps/$w-1.json ] && continue
    sed -i "/^  square:/s/lower: \.00[0-9]* }/lower: $d }/" .tmp/walk/$w/src/skills/locomotion/shared/locomotion.ts
    T=man-balance-feet-mxkcymzr; S=.tmp/walk/probefeet.sh; case $w in pps|ptr|pupt|pcl) T=man-balance-push-mxmiut2u; S=.tmp/walk/probepush.sh;; esac
    bash $S $T .tmp/walk/rep-$w.json > .tmp/walk/reps/$w-$d.log 2>&1
    D=$(tail -1 .tmp/walk/reps/$w-$d.log); cp ${D}look.json .tmp/walk/reps/$w-$d.json; echo "$w $d $(grep -o '[0-9]* down' .tmp/walk/reps/$w-$d.log | head -1)"
    sed -i "/^  square:/s/lower: \.00[0-9]* }/lower: .007 }/" .tmp/walk/$w/src/skills/locomotion/shared/locomotion.ts
  done
done
