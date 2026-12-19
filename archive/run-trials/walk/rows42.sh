cd /c/Users/ostro/RustroverProjects/auto-rpg
for d in 2 3 4; do bash .tmp/walk/replay.sh "stop's step capped at $d m/s2" "D=$d python ../auto-rpg/.tmp/walk/goescap.py"; done
bash .tmp/walk/replay.sh "stop's step capped at 3, hold 0.55" "D=3 python ../auto-rpg/.tmp/walk/goescap.py && sed -i 's/^export const RUN_HOLD = 0.6;/export const RUN_HOLD = 0.55;/' src/control/balance/tuning.ts && grep -q 'RUN_HOLD = 0.55;' src/control/balance/tuning.ts"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
