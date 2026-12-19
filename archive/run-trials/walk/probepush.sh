# Probe with a JSON body file on a task: probejson.sh <task> <body.json>
T=$1
curl -s -m 30 -X POST localhost:5190/tasks/$T/take -H 'content-type: application/json' -d '{"by":"worker"}' > /dev/null
n0=$(grep -c "man-balance-push-mxmiut2u: probed by worker" .tmp/walk/hub.log)
curl -s -m 60 -X POST localhost:5190/tasks/$T/probe -H 'content-type: application/json' --data @$2 | cut -c1-200; echo
until [ $(grep -c "man-balance-push-mxmiut2u: probed by worker" .tmp/walk/hub.log) -gt $n0 ]; do curl -s -m 120 "localhost:5190/tasks/$T?wait=100" > /dev/null; done
echo "== $T $2"; grep "probed by worker" .tmp/walk/hub.log | tail -1 | cut -c1-2600; ls -dt .tmp/hub/$T/probe-*/ | head -1
