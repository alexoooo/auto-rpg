cd /c/Users/ostro/RustroverProjects/auto-rpg
T="sed -i 's/export const RUN_BRAKE = { lead: 0.02, thrust: 0.005, past: 1.5 };/export const RUN_BRAKE = { lead: 0.02, thrust: XX, past: 1.5 };/' src/control/balance/tuning.ts && grep -q 'thrust: XX, past' src/control/balance/tuning.ts"
H="sed -i 's/^export const RUN_HOLD = 0.6;/export const RUN_HOLD = 0.55;/' src/control/balance/tuning.ts && grep -q 'RUN_HOLD = 0.55;' src/control/balance/tuning.ts"
bash .tmp/walk/replay.sh "stop thrust 0" "${T//XX/0}"
bash .tmp/walk/replay.sh "stop thrust 0, hold 0.55" "${T//XX/0} && $H"
bash .tmp/walk/replay.sh "stop thrust -0.005, hold 0.55" "${T//XX/-0.005} && $H"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
