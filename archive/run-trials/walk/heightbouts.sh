# The height bouts: the upright Warrior against the Warrior as he is, then the control, each 600 starts both sides on the probe tree.
for b in lap-upright lap-square; do
  until [ "$(curl -s -m 30 localhost:5190/lapses)" = "[]" ]; do curl -s -m 120 "localhost:5190/lapses?wait=100" > /dev/null; sleep 20; done
  echo "== $b: $(curl -s -m 60 -X POST localhost:5190/lapses -H 'content-type: application/json' --data @.tmp/walk/$b.json | cut -c1-300)"
  sleep 30
  until [ "$(curl -s -m 30 localhost:5190/lapses)" = "[]" ]; do sleep 60; done
  grep "lapses" .tmp/walk/hub.log | tail -2 | cut -c1-300
done
