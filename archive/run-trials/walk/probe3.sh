# probe3.sh <task> <body.json> <tree>: as probe2.sh, but prints the hub's answers and stops on a refusal.
T=$1; W=$3; pat="$T: probed by worker .* in .tmp/walk/$W "
n0=$(grep -c "$pat" .tmp/walk/hub.log)
for i in $(seq 1 120); do
  curl -s -m 30 -X POST localhost:5190/tasks/$T/take -H 'content-type: application/json' -d '{"by":"worker"}' > /dev/null
  r=$(curl -s -m 60 -X POST localhost:5190/tasks/$T/probe -H 'content-type: application/json' --data @$2)
  case "$r" in *'"error":"take it first"'*) sleep 20;; *'"error":"'*) echo "REFUSED: $r" | cut -c1-300; exit 1;; *) break;; esac
done
until [ $(grep -c "$pat" .tmp/walk/hub.log) -gt $n0 ]; do curl -s -m 120 "localhost:5190/tasks/$T?wait=100" > /dev/null; done
grep "$pat" .tmp/walk/hub.log | tail -1 | cut -c1-400
f=$(ls -t .tmp/hub/$T/probe-*/look.json | head -1); echo "${f%look.json}"
