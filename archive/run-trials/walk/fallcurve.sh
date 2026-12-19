#!/bin/bash
# After set $1 is kept: its exact replay, then nulls 1 mm/s at load and 2, 1.5, 1, 0.75, 0.5, 0.25 s before each fall, 4 draws each.
cd /c/Users/ostro/RustroverProjects/auto-rpg
SET=$1
idle() { until [ "$(curl -s -m 30 localhost:5190/moments | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s).now.length)}catch{console.log(-1)}})")" = "0" ]; do sleep 30; done; }
post() { echo "$1 $(date +%T)"; curl -s -m 60 -X POST localhost:5190/drills -H "content-type: application/json" -d "$1" | head -c 60; echo; sleep 5; idle; }
idle
until curl -s -m 60 localhost:5190/moments/$SET | grep -q '"kept"'; do sleep 30; done
post "{\"by\":\"worker\",\"moments\":\"$SET\"}"
for at in '"load"' 2 1.5 1 0.75 0.5 0.25; do post "{\"by\":\"worker\",\"moments\":\"$SET\",\"draws\":4,\"nudge\":0.001,\"at\":$at}"; done
git status --short | grep -v "^??"; echo "fall curve finished $(date +%T)"
