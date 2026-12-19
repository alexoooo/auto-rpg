# probe2.sh <task> <body.json> <tree>: post a probe, wait for the hub's line naming this task and tree, print it and the look it wrote (newest look.json by file time).
T=$1; W=$3; pat="$T: probed by worker .* in .tmp/walk/$W "
n0=$(grep -c "$pat" .tmp/walk/hub.log)
curl -s -m 30 -X POST localhost:5190/tasks/$T/take -H 'content-type: application/json' -d '{"by":"worker"}' > /dev/null
curl -s -m 60 -X POST localhost:5190/tasks/$T/probe -H 'content-type: application/json' --data @$2 > /dev/null
until [ $(grep -c "$pat" .tmp/walk/hub.log) -gt $n0 ]; do curl -s -m 120 "localhost:5190/tasks/$T?wait=100" > /dev/null; done
grep "$pat" .tmp/walk/hub.log | tail -1 | cut -c1-400
f=$(ls -t .tmp/hub/$T/probe-*/look.json | head -1); echo "${f%look.json}"
