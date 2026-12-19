cd /c/Users/ostro/RustroverProjects/auto-rpg
bash .tmp/walk/replay.sh "stop ablate: hand-back 1.5 + landing gain 0 only" "L=0 TOP=1.5 TP=0 python ../auto-rpg/.tmp/walk/stopbrake.py && K=0 python ../auto-rpg/.tmp/walk/stopgain.py"
bash .tmp/walk/replay.sh "stop ablate: no thrust change" "L=0.02 TOP=1.5 TP=0 python ../auto-rpg/.tmp/walk/stopbrake.py && K=0 python ../auto-rpg/.tmp/walk/stopgain.py"
bash .tmp/walk/replay.sh "stop ablate: no lead change" "L=0 TOP=1.5 TP=-0.005 python ../auto-rpg/.tmp/walk/stopbrake.py && K=0 python ../auto-rpg/.tmp/walk/stopgain.py"
bash .tmp/walk/replay.sh "stop ablate: no hand-back change" "L=0.02 TP=-0.005 python ../auto-rpg/.tmp/walk/stopbrake.py && K=0 python ../auto-rpg/.tmp/walk/stopgain.py"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
