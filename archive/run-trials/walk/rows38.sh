cd /c/Users/ostro/RustroverProjects/auto-rpg
S="K=0.01 python ../auto-rpg/.tmp/walk/speedspring.py"
for k in 0.6 0.7; do bash .tmp/walk/replay.sh "fast row, hold from $k" "python ../auto-rpg/.tmp/walk/holdearly3.py $k && $S"; done
bash .tmp/walk/replay.sh "fast row, hold from 0.5, foot 2 cm up" "python ../auto-rpg/.tmp/walk/holdearly3.py 0.5 && $S && H=0.02 python ../auto-rpg/.tmp/walk/footup.py"
bash .tmp/walk/replay.sh "fast row, hold from 0.6, foot 2 cm up" "python ../auto-rpg/.tmp/walk/holdearly3.py 0.6 && $S && H=0.02 python ../auto-rpg/.tmp/walk/footup.py"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
