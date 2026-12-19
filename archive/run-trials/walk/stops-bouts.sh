# stops-bouts.sh: once the walk task is at change, its stops run; then the candidate's 1,200 bouts on main, printing the hub's answer.
T=man-walk-upright-mxn8hfwu
until curl -s localhost:5190/tasks/$T | grep -q '"step":"change"'; do curl -s -m 120 "localhost:5190/tasks/$T?wait=100" > /dev/null; done
bash .tmp/walk/runs.sh $T stops || exit 1
until curl -s localhost:5190/tasks/$T | grep -q '"step":"\(look\|change\)"'; do curl -s -m 120 "localhost:5190/tasks/$T?wait=100" > /dev/null; done
echo "$(date +%H:%M) stops measured: $(grep "$T" .tmp/walk/hub.log | grep measured | tail -1 | cut -c1-200)"
git log --oneline -3
echo "$(date +%H:%M) lapses: $(curl -s -X POST localhost:5190/lapses -H 'content-type: application/json' --data @.tmp/walk/lap-land.json | cut -c1-400)"
