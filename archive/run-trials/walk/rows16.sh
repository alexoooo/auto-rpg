cd /c/Users/ostro/RustroverProjects/auto-rpg
bash .tmp/walk/replay.sh "stop: lead more 0.02 s per m/s short" "L=0.02 python ../auto-rpg/.tmp/walk/stopleadmore.py"
bash .tmp/walk/replay.sh "stop: lead more 0.05 s per m/s short" "L=0.05 python ../auto-rpg/.tmp/walk/stopleadmore.py"
bash .tmp/walk/replay.sh "stop: lead more 0.1 s per m/s short" "L=0.1 python ../auto-rpg/.tmp/walk/stopleadmore.py"
bash .tmp/walk/replay.sh "stop: lead more 0.05 s per m/s short, walk under top + 1" "L=0.05 TOP=1 python ../auto-rpg/.tmp/walk/stopleadmore.py"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
