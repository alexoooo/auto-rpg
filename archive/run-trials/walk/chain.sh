cd /c/Users/ostro/RustroverProjects/auto-rpg
n() { grep '"probed"' hub/log.jsonl | grep its-way | grep -c "$1"; }
w() { b=$(n "$1"); [ -n "$2" ] && b=$2; until [ $(n "$1") -gt $b ]; do sleep 20; done; }
L='"tree":".tmp/walk/both".*"trace"'; b=$(n "$L"); until [ $(n "$L") -gt $b ]; do sleep 20; done; echo lean-done
for f in land stop; do
  T="\"tree\":\".tmp/$( [ $f = land ] && echo strides/land || echo walk/stop )\".*\"trace\""
  b=$(n "$T"); curl -s -X POST localhost:5190/tasks/man-walk-run-its-way-mxf4i7a5/probe -H "content-type: application/json" --data @.tmp/walk/tr59-$f.json | cut -c1-60; echo
  until [ $(n "$T") -gt $b ]; do sleep 20; done; echo $f-done
done
