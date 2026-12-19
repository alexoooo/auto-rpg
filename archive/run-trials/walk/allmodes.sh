# All travel modes at 1.18 and forward at four headings, actor off, on the worktree's code: fall time and shape.
out=$1
: > $out
for h in 1.18 2.75 4.32 5.89; do echo "forward $h $(node .tmp/walk/runshape.mjs .tmp/walk/itsway.json $h 4 forward 2>&1 | grep -v Warn | tail -1)" >> $out; done
for m in facing heading reverse walking circle corner route moved; do echo "$m 1.18 $(node .tmp/walk/runshape.mjs .tmp/walk/itsway.json 1.18 4 $m 2>&1 | grep -v Warn | tail -1)" >> $out; done
echo done >> $out
