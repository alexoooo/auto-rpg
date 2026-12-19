# probemain.sh <cell|own>: probe main's working tree on the push task, retrying the take and the post until the hub accepts it; print its line and look.
T=man-balance-push-mxmiut2u
if [ "$1" = own ]; then body='{"by":"worker","to":"its cell"}'; pat="$T: probed by worker to its cell ("; else body="{\"by\":\"worker\",\"to\":\"its cell\",\"cell\":\"$1\"}"; pat="$T: probed by worker to its cell on its $1 cell ("; fi
n0=$(grep -cF "$pat" .tmp/walk/hub.log)
until r=$(curl -s -m 30 -X POST localhost:5190/tasks/$T/take -H 'content-type: application/json' -d '{"by":"worker"}'; curl -s -m 60 -X POST localhost:5190/tasks/$T/probe -H 'content-type: application/json' -d "$body"); ! echo "$r" | tail -c 300 | grep -q '"error"'; do curl -s -m 120 "localhost:5190/tasks/$T?wait=100" > /dev/null; done
until [ $(grep -cF "$pat" .tmp/walk/hub.log) -gt $n0 ]; do curl -s -m 120 "localhost:5190/tasks/$T?wait=100" > /dev/null; done
grep -F "$pat" .tmp/walk/hub.log | tail -1 | cut -c1-900
ls -t .tmp/hub/$T/probe-*/look.json | head -1
