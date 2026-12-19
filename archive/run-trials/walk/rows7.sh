cd /c/Users/ostro/RustroverProjects/auto-rpg
for k in 0.97 0.94 0.91; do bash .tmp/walk/replay.sh "hold half + heel half + landing reach $k of the spring's" "python ../auto-rpg/.tmp/walk/holdearly.py 0.5 && python ../auto-rpg/.tmp/walk/aimheel.py 0.5 && sed -i 's/  plan.reach = RUN_SPRING.length \* goal.height;/  plan.reach = $k * RUN_SPRING.length * goal.height;/' src/control/balance/carry.ts"; done
powershell -NoProfile -Command "Get-Date -Format HH:mm"
