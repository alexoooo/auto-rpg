# probe .tmp/walk/head with a trace (body JSON in $1 file), its-way taken first; print the probe's logged line and its trace file
T=man-walk-run-its-way-mxf4i7a5; H=localhost:5190/tasks/$T
until s=$(curl -s $H | python -c "import json,sys;print(json.load(sys.stdin)['step'])" 2>/dev/null) && [ -n "$s" ] && [ "$s" != "measure" ]; do sleep 15; done
curl -s -X POST $H/take -H "content-type: application/json" -d '{"by":"worker"}' > /dev/null
curl -s -X POST $H/probe -H "content-type: application/json" --data @"$1" | python -c "import json,sys;d=json.load(sys.stdin);print('probe', d.get('error'))"
sleep 20
until curl -s $H | python -c "import json,sys;d=json.load(sys.stdin);sys.exit(0 if (d.get('next') or {}).get('who')!='hub' else 1)"; do sleep 15; done
grep '"probed"' /c/Users/ostro/RustroverProjects/auto-rpg/hub/log.jsonl | grep $T | tail -1 | python -c "
import json,sys
d=json.loads(sys.stdin.read()); print(d['at'], d.get('code'), d.get('failed'), json.dumps(d.get('count')), d.get('trace'))"
