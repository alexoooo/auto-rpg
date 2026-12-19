cd /c/Users/ostro/RustroverProjects/auto-rpg
bash .tmp/walk/falltrace.sh "stop lead 0.05 fall trace" "L=0.05 python ../auto-rpg/.tmp/walk/stoplead.py"
bash .tmp/walk/replay.sh "stop: lead less 0.01 s per m/s short" "L=0.01 python ../auto-rpg/.tmp/walk/stoplead.py"
bash .tmp/walk/replay.sh "stop: lead less 0.02 s per m/s short" "L=0.02 python ../auto-rpg/.tmp/walk/stoplead.py"
bash .tmp/walk/replay.sh "stop: lead less 0.02 s per m/s short, walk under top + 1" "L=0.02 TOP=1 python ../auto-rpg/.tmp/walk/stoplead.py"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
