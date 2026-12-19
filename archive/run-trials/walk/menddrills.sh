#!/bin/bash
# The mend's drills of set $1: both, the way alone, the aim alone; the tree restored to HEAD after.
cd /c/Users/ostro/RustroverProjects/auto-rpg
SET=$1
idle() { until [ "$(curl -s -m 30 localhost:5190/moments | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s).now.length)}catch{console.log(-1)}})")" = "0" ]; do sleep 15; done; }
post() { echo "$1 $(date +%T)"; curl -s -m 60 -X POST localhost:5190/drills -H "content-type: application/json" -d "{\"by\":\"worker\",\"moments\":\"$SET\"}" | head -c 60; echo; idle; }
FILES="src/control/balance/step.ts src/control/balance/swing.ts src/control/balance/tuning.ts src/skills/locomotion/balance/index.ts"
idle
for v in both way aim; do
  git checkout -- $FILES
  node .tmp/walk/reaches-edit.mjs || exit 1
  [ $v = both ] || node .tmp/walk/variant.mjs $v || exit 1
  npx tsc --noEmit -p . || exit 1
  post $v
done
git checkout -- $FILES
node .tmp/walk/reaches-edit.mjs
git status --short | grep -v "^??"; echo "mend drills done $(date +%T)"
