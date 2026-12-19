cd /c/Users/ostro/RustroverProjects/auto-rpg
U="python ../auto-rpg/.tmp/walk/landunflown.py"
bash .tmp/walk/replay.sh "landed + unflown landing past neutral" "$U"
for k in 0.1 0.2; do bash .tmp/walk/replay.sh "landed + unflown landing + gain $k slowing" "$U && K=$k python ../auto-rpg/.tmp/walk/stopgain2.py"; done
bash .tmp/walk/replay.sh "landed + gain 0.1 slowing" "K=0.1 python ../auto-rpg/.tmp/walk/stopgain2.py"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
