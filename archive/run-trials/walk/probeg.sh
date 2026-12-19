# Probe a worktree on the push task's cell with the steps traced on four calm trials; print the hub's line and the probe folder.
T=man-balance-push-mxmiut2u
node -e "const fs=require('fs');const j=JSON.parse(fs.readFileSync('.tmp/walk/probeg.json','utf8'));if('$1'!=='-')j.tree='$1';fs.writeFileSync('.tmp/walk/probe-run.json',JSON.stringify(j))"
curl -s -m 30 -X POST localhost:5190/tasks/$T/take -H 'content-type: application/json' -d '{"by":"worker"}' > /dev/null
n0=$(grep -c "probed by worker" .tmp/walk/hub.log)
curl -s -m 60 -X POST localhost:5190/tasks/$T/probe -H 'content-type: application/json' --data @.tmp/walk/probe-run.json | cut -c1-80; echo
until [ $(grep -c "probed by worker" .tmp/walk/hub.log) -gt $n0 ]; do curl -s -m 120 "localhost:5190/tasks/$T?wait=100" > /dev/null; done
echo "== $1 $(git -C $1 log --oneline -1 | cut -c1-60)"; tail -1 .tmp/walk/hub.log | cut -c1-1800; ls -dt .tmp/hub/$T/probe-*/ | head -1
