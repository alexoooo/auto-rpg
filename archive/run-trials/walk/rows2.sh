cd /c/Users/ostro/RustroverProjects/auto-rpg
bash .tmp/walk/replay.sh "stance time with landing, gain 190" "GAIN=190 python ../auto-rpg/.tmp/walk/steptogether.py"
bash .tmp/walk/replay.sh "stance shortened only, with landing, gain 190" "GAIN=190 python ../auto-rpg/.tmp/walk/stepshorten.py"
bash .tmp/walk/replay.sh "hold from half + stance time with landing 190" "python ../auto-rpg/.tmp/walk/holdearly.py 0.5 && GAIN=190 python ../auto-rpg/.tmp/walk/steptogether.py"
bash .tmp/walk/replay.sh "hold from half + shortened only 190" "python ../auto-rpg/.tmp/walk/holdearly.py 0.5 && GAIN=190 python ../auto-rpg/.tmp/walk/stepshorten.py"
bash .tmp/walk/replay.sh "hold from half + shortened only 95" "python ../auto-rpg/.tmp/walk/holdearly.py 0.5 && GAIN=95 python ../auto-rpg/.tmp/walk/stepshorten.py"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
