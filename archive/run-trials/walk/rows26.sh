cd /c/Users/ostro/RustroverProjects/auto-rpg
bash .tmp/walk/replay.sh "every step lifts for its speed" "python ../auto-rpg/.tmp/walk/liftspeed2.py"
bash .tmp/walk/replay.sh "the flying steps lift for their speed" "python - <<'PY'
import io
p='src/control/balance/step.ts'
s=io.open(p,encoding='utf8',newline='').read()
a='      lift: liftAt(tuning, p),\n'
assert s.count(a)==1
io.open(p,'w',encoding='utf8',newline='').write(s.replace(a,'      lift: liftAt(tuning, Math.max(p, hypot(velocity.x, velocity.z))),\n'))
PY"
powershell -NoProfile -Command "Get-Date -Format HH:mm"
