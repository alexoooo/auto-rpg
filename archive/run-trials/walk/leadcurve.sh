#!/bin/bash
# The exact replay of set $1, then its nulls nudged 1 mm/s at load, 0.5 s, 0.25 s, the lift and the landing, 4 draws each.
cd /c/Users/ostro/RustroverProjects/auto-rpg
SET=$1
idle() { until [ "$(curl -s -m 30 localhost:5190/moments | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s).now.length)}catch{console.log(-1)}})")" = "0" ]; do sleep 15; done; }
post() { echo "$1 $(date +%T)"; curl -s -m 60 -X POST localhost:5190/drills -H "content-type: application/json" -d "$1" | head -c 60; echo; idle; }
idle
[ -n "$REPLAY" ] && post "{\"by\":\"worker\",\"moments\":\"$SET\"}"
for at in '"load"' 0.5 0.25 0 '"landing"'; do post "{\"by\":\"worker\",\"moments\":\"$SET\",\"draws\":4,\"nudge\":0.001,\"at\":$at}"; done
git status --short | grep -v "^??"; echo "curve done $(date +%T)"
