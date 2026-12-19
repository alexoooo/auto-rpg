cd /c/Users/ostro/RustroverProjects/auto-rpg
LEAD="sed -i 's/lead: 0.02, thrust: 0.005, past: 1.5/lead: 0.05, thrust: 0.005, past: 1.5/' src/control/balance/tuning.ts"
bash .tmp/walk/replay.sh "landed + unflown landing past the stance foot" "python ../auto-rpg/.tmp/walk/landunflown0.py"
bash .tmp/walk/replay.sh "lead 0.05 + unflown landing past the stance foot" "$LEAD && python ../auto-rpg/.tmp/walk/landunflown0.py"
bash .tmp/walk/replay.sh "lead 0.05 + unflown landing past neutral" "$LEAD && python ../auto-rpg/.tmp/walk/landunflown.py"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
