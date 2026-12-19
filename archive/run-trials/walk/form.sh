# A form's whole reading ($1 label; the worktree as it is): upright row paired against running18, then the marks at 1.5-3.5 and >2.5 m/s.
bash .tmp/walk/run-row.sh "$1" .tmp/walk/run-probe-a9064472ac19.json | grep -E "probe-|flying steps|seconds run|top m/s"
bash .tmp/walk/marks.sh "$1" > /dev/null; p=$(ls -t .tmp/walk/marks-probe-*.json | head -1); echo "marks $p"
node .tmp/walk/stance-table.cjs $p 1.5 3.5 | grep -E "stances|stance s|ahead|hip height|knee at|vy take|pitch" | tr -s ' ' | tr '\n' ';'; echo
echo -n ">2.5: "; node .tmp/walk/stance-table.cjs $p 2.5 3.5 | grep -E "stances|ahead" | tr -s ' ' | tr '\n' ';'; echo
node .tmp/walk/swing-table.cjs $p; node .tmp/walk/phase-marks.cjs $p; node .tmp/walk/scissor.cjs $p | head -1
