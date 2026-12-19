#!/bin/bash
# Set $1 on the mended reader: its replay, then nulls 1 mm/s, 8 draws at 2, 1.5, 1, 0.75 s before each fall and 4 at load, 0.5, 0.25.
cd /c/Users/ostro/RustroverProjects/auto-rpg
SET=$1
count() { curl -s -m 30 "localhost:5190/$1" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{const j=JSON.parse(s);console.log((j.now||j).length)}catch{console.log(-1)}})"; }
idle() { until [ "$(count moments)" = "0" ] && [ "$(count lapses)" = "0" ]; do sleep 30; done; }
post() { echo "$1 $(date +%T)"; curl -s -m 60 -X POST localhost:5190/drills -H "content-type: application/json" -d "$1" | head -c 60; echo; sleep 5; idle; }
idle
post "{\"by\":\"worker\",\"moments\":\"$SET\"}"
for at in 2 1.5 1 0.75; do post "{\"by\":\"worker\",\"moments\":\"$SET\",\"draws\":8,\"nudge\":0.001,\"at\":$at}"; done
for at in '"load"' 0.5 0.25; do post "{\"by\":\"worker\",\"moments\":\"$SET\",\"draws\":4,\"nudge\":0.001,\"at\":$at}"; done
git status --short | grep -v "^??"; echo "fall curve 2 finished $(date +%T)"
