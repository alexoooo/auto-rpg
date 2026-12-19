cd /c/Users/ostro/RustroverProjects/auto-rpg
bash .tmp/walk/replay.sh "stop best + the unflown landing" "L=0.05 TOP=1 TP=-0.01 python ../auto-rpg/.tmp/walk/stopbrake.py && python ../auto-rpg/.tmp/walk/landunflown.py"
bash .tmp/walk/replay.sh "the unflown landing alone" "python ../auto-rpg/.tmp/walk/landunflown.py"
bash .tmp/walk/replay.sh "stop L0.05 TOP1 TP-0.005 + the unflown landing" "L=0.05 TOP=1 TP=-0.005 python ../auto-rpg/.tmp/walk/stopbrake.py && python ../auto-rpg/.tmp/walk/landunflown.py"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
