#!/bin/bash
# The mend's bouts at three more gap sets, then B's (feet without sooner, in the tree) at the same, restored after.
cd /c/Users/ostro/RustroverProjects/auto-rpg
F=src/skills/locomotion/balance/index.ts
idle() { until [ "$(curl -s -m 30 localhost:5190/lapses | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s).length)}catch{console.log(-1)}})")" = "0" ]; do sleep 30; done; }
sleep 8
for n in 113 114 115; do curl -s -m 60 -X POST localhost:5190/lapses -H "content-type: application/json" --data-binary @.tmp/walk/m-$n.json | head -c 40; echo; done
idle; echo "mend done $(date +%T)"
sed -i "s/follow: 0.75, sooner: true } });/follow: 0.75 } });/" $F
grep -q "follow: 0.75 } });" $F || { echo "edit failed"; exit 1; }
for n in 113 114 115; do curl -s -m 60 -X POST localhost:5190/lapses -H "content-type: application/json" --data-binary @.tmp/walk/m-$n.json | head -c 40; echo; done
idle; git checkout -- $F; git status --short | grep -v "^??"; echo "B done $(date +%T)"
