cd /c/Users/ostro/RustroverProjects/auto-rpg
M() { echo "sed -i 's/export const RUN_LINE = { most: 0.04, lean: 20 };/export const RUN_LINE = { most: $1, lean: 20 };/' src/control/balance/carry.ts"; }
bash .tmp/walk/replay.sh "heel half + lever to 0.08" "python ../auto-rpg/.tmp/walk/aimheel.py 0.5 && $(M 0.08)"
bash .tmp/walk/replay.sh "heel half + lever to 0.12" "python ../auto-rpg/.tmp/walk/aimheel.py 0.5 && $(M 0.12)"
bash .tmp/walk/replay.sh "heel + lever to 0.12" "python ../auto-rpg/.tmp/walk/aimheel.py 1 && $(M 0.12)"
bash .tmp/walk/replay.sh "hold half + heel half + lever to 0.08" "python ../auto-rpg/.tmp/walk/holdearly.py 0.5 && python ../auto-rpg/.tmp/walk/aimheel.py 0.5 && $(M 0.08)"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
