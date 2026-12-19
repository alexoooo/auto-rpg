cd /c/Users/ostro/RustroverProjects/auto-rpg
bash .tmp/walk/replay.sh "heel half + hold's place from half, its height from take-off" "python ../auto-rpg/.tmp/walk/holdearly2.py 0.5 && python ../auto-rpg/.tmp/walk/aimheel.py 0.5"
bash .tmp/walk/replay.sh "hold half + heel half + hold no lower than 0.03 under the ground" "python ../auto-rpg/.tmp/walk/holdearly.py 0.5 && python ../auto-rpg/.tmp/walk/aimheel.py 0.5 && python ../auto-rpg/.tmp/walk/holdbelow.py 0.03"
bash .tmp/walk/replay.sh "hold half + heel half + hold at the ground" "python ../auto-rpg/.tmp/walk/holdearly.py 0.5 && python ../auto-rpg/.tmp/walk/aimheel.py 0.5 && python ../auto-rpg/.tmp/walk/holdbelow.py 0"
bash .tmp/walk/replay.sh "hold half + heel half + take-off past the sole" "python ../auto-rpg/.tmp/walk/holdearly.py 0.5 && python ../auto-rpg/.tmp/walk/aimheel.py 0.5 && python ../auto-rpg/.tmp/walk/launchpast.py"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
