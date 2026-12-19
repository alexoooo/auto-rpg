cd /c/Users/ostro/RustroverProjects/auto-rpg
sed -i 's/stopDown \[^;\]\*|stubs/stopDown [^;]*|stopSpeed [^;]*|stubs/' .tmp/walk/replay.sh
bash .tmp/walk/replay.sh "stop: braking gain 0.15" "K=0.15 python ../auto-rpg/.tmp/walk/stopgain.py"
bash .tmp/walk/replay.sh "stop: braking gain 0.3" "K=0.3 python ../auto-rpg/.tmp/walk/stopgain.py"
bash .tmp/walk/replay.sh "stop: braking gain 0.3, thrust paired 0.5" "K=0.3 PAIR=0.5 python ../auto-rpg/.tmp/walk/stopgain.py"
bash .tmp/walk/replay.sh "stop: braking gain 0.6, thrust paired 0.5" "K=0.6 PAIR=0.5 python ../auto-rpg/.tmp/walk/stopgain.py"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
