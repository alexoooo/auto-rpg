#!/bin/bash
# The new set's replay and load null on committed code, then one drill a margin X with feet's sooner set to X in the tree, restored after each.
cd /c/Users/ostro/RustroverProjects/auto-rpg
SET=$1; F=src/skills/locomotion/balance/index.ts
idle() { until [ "$(curl -s -m 30 localhost:5190/moments | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s).now.length)}catch{console.log(-1)}})")" = "0" ]; do sleep 15; done; }
post() { curl -s -m 60 -X POST localhost:5190/drills -H "content-type: application/json" -d "$1" | head -c 60; echo; }
idle
post "{\"by\":\"worker\",\"moments\":\"$SET\"}"; idle
post "{\"by\":\"worker\",\"moments\":\"$SET\",\"draws\":4}"; idle
for X in 0 0.025 0.05 0.075 0.1 0.15; do
  sed -i "s/sooner: -1 } });/sooner: $X } });/" $F
  grep -q "sooner: $X } });" $F || { echo "edit failed $X"; exit 1; }
  echo "X=$X $(date +%T)"; post "{\"by\":\"worker\",\"moments\":\"$SET\"}"; idle
  git checkout -- $F
done
git status --short | grep -v "^??"; date
