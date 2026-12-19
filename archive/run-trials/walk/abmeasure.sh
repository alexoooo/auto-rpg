# Usage: abmeasure.sh <tree> <value or ""> : its-way's run with ankleBear set, every reading the guide asked.
cd "$1" && git checkout -q -- assets && node .tmp/walk/setrun.mjs ${2:+ankleBear=$2} ${2:+b:ankleBear=$2} >/dev/null
echo "== ankleBear [$2]"
node .tmp/walk/push.mjs .tmp/walk/itsway.json 1.18 2>&1 | grep -v Warn | tail -5
node .tmp/walk/slap.mjs .tmp/walk/itsway.json 1.18 2>&1 | grep "^fell" | sed 's/; signs.*//'
node .tmp/walk/manforce.mjs .tmp/walk/itsway.json 1.18 2>&1 | grep -v Warn | tail -4
node .tmp/walk/dropsplit.mjs .tmp/walk/itsway.json 1.18 2>&1 | grep -v Warn | tail -3
for h in 1.18 4.32; do node .tmp/walk/runshape.mjs .tmp/walk/itsway.json $h 4 forward 2>&1 | grep "^fell" | sed "s/^/h $h /"; done
