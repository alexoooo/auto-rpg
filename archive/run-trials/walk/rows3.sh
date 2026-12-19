cd /c/Users/ostro/RustroverProjects/auto-rpg
bash .tmp/walk/replay.sh "stance time from the lean, 0.29 s/rad" "K=0.29 python ../auto-rpg/.tmp/walk/leanstance.py"
bash .tmp/walk/replay.sh "stance time from the lean, 0.15 s/rad" "K=0.15 python ../auto-rpg/.tmp/walk/leanstance.py"
bash .tmp/walk/replay.sh "hold from half + stance time from the lean 0.29" "python ../auto-rpg/.tmp/walk/holdearly.py 0.5 && K=0.29 python ../auto-rpg/.tmp/walk/leanstance.py"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
