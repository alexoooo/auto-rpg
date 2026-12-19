cd /c/Users/ostro/RustroverProjects/auto-rpg
for v in "0.02 0.005 1" "0.02 0.005 0.5" "0.05 0.005 1.5" "0.05 0.005 1" "0.03 0.005 1"; do set -- $v
bash .tmp/walk/replay.sh "brake lead $1 thrust $2 past $3" "sed -i 's/export const RUN_BRAKE = { lead: 0.02, thrust: 0.005, past: 1.5 };/export const RUN_BRAKE = { lead: $1, thrust: $2, past: $3 };/' src/control/balance/tuning.ts && grep -q 'lead: $1, thrust: $2, past: $3' src/control/balance/tuning.ts"
done
powershell -NoProfile -Command "Get-Date -Format HH:mm"
