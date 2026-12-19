# runs.sh <task> <run>...: ask each run in turn, waiting while the hub measures or holds it, then until its ran line; stops on any other refusal.
T=$1; shift
for R in "$@"; do
  n0=$(wc -l < .tmp/walk/hub.log)
  while :; do
    curl -s -m 30 -X POST localhost:5190/tasks/$T/take -H 'content-type: application/json' -d '{"by":"worker"}' > /dev/null
    r=$(curl -s -m 60 -X POST localhost:5190/tasks/$T/run -H 'content-type: application/json' -d "{\"by\":\"worker\",\"run\":\"$R\"}")
    case "$r" in *'"error":"the hub is'*|*'"error":"hub holds'*|*'"error":"take it first'*) curl -s -m 120 "localhost:5190/tasks/$T?wait=100" > /dev/null;; *'"error":"'*) echo "$(date +%H:%M) $R REFUSED: $r" | cut -c1-400; exit 1;; *) break;; esac
  done
  echo "$(date +%H:%M) $R asked"
  until grep -q "$T: its $R run" <(tail -n +$((n0 + 1)) .tmp/walk/hub.log); do curl -s -m 120 "localhost:5190/tasks/$T?wait=100" > /dev/null; done
  echo "$(date +%H:%M) $R done:"; grep "$T: " .tmp/walk/hub.log | tail -3 | cut -c1-300
done
