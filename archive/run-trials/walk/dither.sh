# Play each tree's paces with upright's height dithered by 10 micrometres: a different path through the same physics, for the spread.
for d in .00701 .00699; do
  for w in pfql pfa pup pfl pfq pps; do sed -i "/^  square:/s/lower: \.00[0-9]* }/lower: $d }/" .tmp/walk/$w/src/skills/locomotion/shared/locomotion.ts; done
  for w in pfql pfa pup pfl pfq pps; do
    T=man-balance-feet-mxkcymzr; S=.tmp/walk/probefeet.sh; [ $w = pps ] && { T=man-balance-push-mxmiut2u; S=.tmp/walk/probejson.sh; }
    bash $S $T .tmp/walk/rep-$w.json > .tmp/walk/reps/$w-$d.log 2>&1
    D=$(tail -1 .tmp/walk/reps/$w-$d.log); cp ${D}look.json .tmp/walk/reps/$w-$d.json; echo "$w $d $(grep -o '[0-9]* down' .tmp/walk/reps/$w-$d.log | head -1)"
  done
done
for w in pfql pfa pup pfl pfq pps; do sed -i "/^  square:/s/lower: \.00[0-9]* }/lower: .007 }/" .tmp/walk/$w/src/skills/locomotion/shared/locomotion.ts; done
