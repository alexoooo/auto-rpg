cd /c/Users/ostro/RustroverProjects/auto-rpg
bash .tmp/walk/replay.sh "stance brakes from its stride's pace" "python ../auto-rpg/.tmp/walk/latchbrake.py"
bash .tmp/walk/replay.sh "stance brakes and leans from its stride's pace" "LEAN=1 python ../auto-rpg/.tmp/walk/latchbrake.py"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
