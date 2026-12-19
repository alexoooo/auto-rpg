cd /c/Users/ostro/RustroverProjects/auto-rpg
T="sed -i 's/export const RUN_BRAKE = { lead: 0.02, thrust: 0.005, past: 1.5 };/export const RUN_BRAKE = { lead: 0.02, thrust: XX, past: 1.5 };/' src/control/balance/tuning.ts && grep -q 'thrust: XX, past' src/control/balance/tuning.ts"
H="sed -i 's/^export const RUN_HOLD = 0.6;/export const RUN_HOLD = 0.55;/' src/control/balance/tuning.ts && grep -q 'RUN_HOLD = 0.55;' src/control/balance/tuning.ts"
bash .tmp/walk/replay.sh "stop thrust 0.01" "${T//XX/0.01}"
bash .tmp/walk/replay.sh "stop thrust 0.015" "${T//XX/0.015}"
bash .tmp/walk/replay.sh "stop thrust 0.01, hold 0.55" "${T//XX/0.01} && $H"
bash .tmp/walk/replay.sh "stop thrust 0.015, hold 0.55" "${T//XX/0.015} && $H"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
