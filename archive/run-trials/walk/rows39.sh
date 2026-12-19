cd /c/Users/ostro/RustroverProjects/auto-rpg
for v in "0.55 0.01" "0.6 0.015" "0.6 0.02" "0.55 0.015"; do set -- $v
bash .tmp/walk/replay.sh "hold $1, quicker $2" "sed -i 's/^export const RUN_HOLD = 0.6;/export const RUN_HOLD = $1;/; s/quicker: 0.01,/quicker: $2,/' src/control/balance/tuning.ts && grep -q 'RUN_HOLD = $1;' src/control/balance/tuning.ts && grep -q 'quicker: $2,' src/control/balance/tuning.ts"
done
powershell -NoProfile -Command "Get-Date -Format HH:mm"
