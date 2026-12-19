cd /c/Users/ostro/RustroverProjects/auto-rpg
U="python ../auto-rpg/.tmp/walk/landunflown.py"
for k in 0.3 0.4; do bash .tmp/walk/replay.sh "planted: unflown + gain $k" "$U && K=$k python ../auto-rpg/.tmp/walk/stopgain2.py"; done
bash .tmp/walk/replay.sh "planted: unflown + gain 0.2 + lead 0.05" "$U && K=0.2 python ../auto-rpg/.tmp/walk/stopgain2.py && sed -i 's/lead: 0.02, thrust/lead: 0.05, thrust/' src/control/balance/tuning.ts"
bash .tmp/walk/replay.sh "planted: unflown + gain 0.2, past 1" "$U && K=0.2 python ../auto-rpg/.tmp/walk/stopgain2.py && sed -i 's/past: 1.5 }/past: 1 }/' src/control/balance/tuning.ts"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
