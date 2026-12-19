cd /c/Users/ostro/RustroverProjects/auto-rpg
M() { echo "sed -i 's/export const RUN_LINE = { most: 0.04, lean: 20 };/export const RUN_LINE = { most: $1, lean: 20 };/' src/control/balance/carry.ts"; }
bash .tmp/walk/replay.sh "heel half + lever to 0.16" "python ../auto-rpg/.tmp/walk/aimheel.py 0.5 && $(M 0.16)"
bash .tmp/walk/replay.sh "heel half + lever to 0.2" "python ../auto-rpg/.tmp/walk/aimheel.py 0.5 && $(M 0.2)"
bash .tmp/walk/replay.sh "heel 0.75 + lever to 0.16" "python ../auto-rpg/.tmp/walk/aimheel.py 0.75 && $(M 0.16)"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
