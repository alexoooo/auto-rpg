#!/bin/bash
# After the lapses end: 4 more draws at the leads where the decided falls sit (2, 1.5, 1, 0.75 s).
cd /c/Users/ostro/RustroverProjects/auto-rpg
SET=$1
count() { curl -s -m 30 "localhost:5190/$1" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{const j=JSON.parse(s);console.log((j.now||j).length)}catch{console.log(-1)}})"; }
until [ "$(count lapses)" = "0" ]; do sleep 30; done
idle() { until [ "$(count moments)" = "0" ]; do sleep 30; done; }
post() { echo "$1 $(date +%T)"; curl -s -m 60 -X POST localhost:5190/drills -H "content-type: application/json" -d "$1" | head -c 60; echo; sleep 5; idle; }
idle
for at in 2 1.5 1 0.75; do post "{\"by\":\"worker\",\"moments\":\"$SET\",\"draws\":4,\"nudge\":0.001,\"at\":$at}"; done
echo "edge draws finished $(date +%T)"
