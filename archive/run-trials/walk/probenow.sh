# probe .tmp/walk/head with a trace (body JSON in $1) beside whatever the hub does; wait for its probed line; print it
T=man-walk-run-its-way-mxf4i7a5; H=localhost:5190/tasks/$T; LOG=/c/Users/ostro/RustroverProjects/auto-rpg/hub/log.jsonl
n0=$(grep -c "\"probed\".*$T" $LOG)
curl -s -X POST $H/probe -H "content-type: application/json" --data @"$1" | cut -c1-300; echo
until [ "$(grep -c "\"probed\".*$T" $LOG)" -gt "$n0" ]; do sleep 15; done
grep '"probed"' $LOG | grep $T | tail -1 | python -c "
import json,sys
d=json.loads(sys.stdin.read()); print(d['at'], d.get('code'), d.get('failed'), json.dumps(d.get('count')), d.get('trace'))"
