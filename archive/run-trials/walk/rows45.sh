cd /c/Users/ostro/RustroverProjects/auto-rpg
T="sed -i 's/export const RUN_BRAKE = { lead: 0.02, thrust: 0.005, past: 1.5 };/export const RUN_BRAKE = { lead: 0.02, thrust: XX, past: 1.5 };/' src/control/balance/tuning.ts && grep -q 'thrust: XX, past' src/control/balance/tuning.ts"
H="sed -i 's/^export const RUN_HOLD = 0.6;/export const RUN_HOLD = YY;/' src/control/balance/tuning.ts && grep -q 'RUN_HOLD = YY;' src/control/balance/tuning.ts"
for v in "0.01 0.575" "0.0075 0.575" "0.0075 0.55"; do set -- $v; a=${T//XX/$1}; b=${H//YY/$2}
bash .tmp/walk/replay.sh "stop thrust $1, hold $2" "$a && $b"; done
bash .tmp/walk/replay.sh "stop thrust 0.01, hold 0.55, stop step cap 3" "${T//XX/0.01} && ${H//YY/0.55} && D=3 python ../auto-rpg/.tmp/walk/goescap.py"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
