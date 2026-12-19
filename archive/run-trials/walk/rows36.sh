cd /c/Users/ostro/RustroverProjects/auto-rpg
for p in 2 2.5 3; do bash .tmp/walk/replay.sh "hand-back sooner: past $p" "sed -i 's/past: 1.5 }/past: $p }/' src/control/balance/tuning.ts && grep -q 'past: $p }' src/control/balance/tuning.ts"; done
powershell -NoProfile -Command "Get-Date -Format HH:mm"
