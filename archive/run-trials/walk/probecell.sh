# Probe a tree on a task's cell (or another cell): print the hub's line and the probe folder. probecell.sh <task> <tree> [cell]
T=$1; TREE=$2; CELL=$3
if [ -n "$CELL" ]; then B="{\"by\":\"worker\",\"to\":\"its cell\",\"tree\":\"$TREE\",\"cell\":\"$CELL\"}"; else B="{\"by\":\"worker\",\"to\":\"its cell\",\"tree\":\"$TREE\"}"; fi
curl -s -m 30 -X POST localhost:5190/tasks/$T/take -H 'content-type: application/json' -d '{"by":"worker"}' > /dev/null
n0=$(grep -c "probed by worker" .tmp/walk/hub.log)
curl -s -m 60 -X POST localhost:5190/tasks/$T/probe -H 'content-type: application/json' -d "$B" | cut -c1-200; echo
until [ $(grep -c "probed by worker" .tmp/walk/hub.log) -gt $n0 ]; do curl -s -m 120 "localhost:5190/tasks/$T?wait=100" > /dev/null; done
echo "== $T $TREE ${CELL:-its cell}"; grep "probed by worker" .tmp/walk/hub.log | tail -1 | cut -c1-2600; ls -dt .tmp/hub/$T/probe-*/ | head -1
