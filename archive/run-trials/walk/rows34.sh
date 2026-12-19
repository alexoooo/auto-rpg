cd /c/Users/ostro/RustroverProjects/auto-rpg
for b in 0.1 0.15 0.05; do bash .tmp/walk/replay.sh "brake $b on 4522a43be" "sed -i 's/brake: 0.2 }/brake: $b }/' src/control/balance/step.ts && grep -q 'brake: $b }' src/control/balance/step.ts"; done
bash .tmp/walk/replay.sh "RUN_BRAKE past 1 on 4522a43be" "sed -i 's/past: 1.5 }/past: 1 }/' src/control/balance/tuning.ts && grep -q 'past: 1 }' src/control/balance/tuning.ts"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
