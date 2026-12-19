# Take a task once the hub lets go of it, ask a run, wait for the run's line in the hub log: takerun.sh <task> <run>...
T=$1; shift
for r in "$@"; do
  for i in $(seq 1 400); do
    out=$(curl -s -m 30 -X POST localhost:5190/tasks/$T/take -H 'content-type: application/json' -d '{"by":"worker"}')
    echo "$out" | grep -q '"error":"' || break
    curl -s -m 120 "localhost:5190/tasks/$T?wait=100" > /dev/null
  done
  n0=$(grep -c "$T: its $r run" .tmp/walk/hub.log)
  ans=$(curl -s -m 60 -X POST localhost:5190/tasks/$T/run -H 'content-type: application/json' -d "{\"by\":\"worker\",\"run\":\"$r\"}" | cut -c1-200)
  echo "== asked $r: $ans"
  echo "$ans" | grep -q '"error":"' && { echo "== refused, stopping"; exit 1; }
  until [ $(grep -c "$T: its $r run" .tmp/walk/hub.log) -gt $n0 ]; do curl -s -m 120 "localhost:5190/tasks/$T?wait=100" > /dev/null; done
  grep "$T: its $r run" .tmp/walk/hub.log | tail -2 | cut -c1-200
done
