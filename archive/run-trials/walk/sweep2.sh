#!/bin/bash
# One drill a margin X of set $1 (feet's sooner set to X in the tree, restored after each); X=100 is the rule off.
cd /c/Users/ostro/RustroverProjects/auto-rpg
SET=$1; shift; F=src/skills/locomotion/balance/index.ts
idle() { until [ "$(curl -s -m 30 localhost:5190/moments | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s).now.length)}catch{console.log(-1)}})")" = "0" ]; do sleep 15; done; }
idle
for X in "$@"; do
  sed -i "s/sooner: -1 } });/sooner: $X } });/" $F
  grep -q "sooner: $X } });" $F || { echo "edit failed $X"; exit 1; }
  echo "X=$X $(date +%T)"; curl -s -m 60 -X POST localhost:5190/drills -H "content-type: application/json" -d "{\"by\":\"worker\",\"moments\":\"$SET\"}" | head -c 40; echo; idle
  git checkout -- $F
done
git status --short | grep -v "^??"; date
