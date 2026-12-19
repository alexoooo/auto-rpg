cd /c/Users/ostro/RustroverProjects/auto-rpg
n() { grep '"probed"' hub/log.jsonl | grep its-way | grep -c "$1"; }
T='"tree":".tmp/walk/stop".*"trace"'; b=$(n "$T"); [ -f .tmp/walk/q60.b ] || echo $b > .tmp/walk/q60.b
until ! pgrep -f chain.sh >/dev/null 2>&1 && [ "$(cat .tmp/walk/chain.done 2>/dev/null)" != "" ] || [ $(n "$T") -gt 0 ] && grep '"probed"' hub/log.jsonl | grep its-way | tail -1 | grep -q '"tree":".tmp/walk/stop"'; do sleep 20; done
A='"tree":".tmp/walk/aim".*"trace"'; a=$(n "$A")
curl -s -X POST localhost:5190/tasks/man-walk-run-its-way-mxf4i7a5/probe -H "content-type: application/json" --data @.tmp/walk/tr60.json | cut -c1-60; echo
until [ $(n "$A") -gt $a ]; do sleep 20; done
grep '"probed"' hub/log.jsonl | grep its-way | grep '"tree":".tmp/walk/aim"' | tail -1 | python -c "
import json,sys
d=json.loads(sys.stdin.read()); print(d['code'],d.get('count'),d.get('trace'))
lk=json.load(open(d['look']+'/look.json')); print(lk['short']); print(' | '.join(f\"{s['name']} {s['value']}\" for s in lk['shape']))"
