#!/bin/bash
# At each lane count: the hub started with AUTO_RPG_LANES=N, then three runs (a lapses reading of 200 bouts, a drill of 1,012 plays, a keep of 120 bouts),
# each timed whole, and each processor's load sampled for 60 s from 75 s into it. The hub is left running at the last count.
cd /c/Users/ostro/RustroverProjects/auto-rpg
OUT=.tmp/walk/lanesbench.txt
count() { curl -s -m 30 "localhost:5190/$1" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{const j=JSON.parse(s);console.log((j.now||j).length)}catch{console.log(-1)}})"; }
hubpid() { netstat -ano | grep ":5190 " | grep LISTENING | awk '{print $NF}' | head -1; }
stop() { local p=$(hubpid); [ -n "$p" ] && taskkill //PID $p //T //F > /dev/null 2>&1; until [ -z "$(hubpid)" ]; do sleep 1; done; }
start() { AUTO_RPG_LANES=$1 npm run hub > .tmp/walk/hub.log 2>&1 & until grep -q "localhost:5190" .tmp/walk/hub.log 2>/dev/null; do sleep 1; done; }
sample() {
  powershell.exe -NoProfile -Command "\$s = Get-Counter '\Processor(*)\% Processor Time' -SampleInterval 1 -MaxSamples 60; \$by = @{}; foreach (\$x in \$s) { foreach (\$c in \$x.CounterSamples) { if (\$c.InstanceName -ne '_total') { \$by[\$c.InstanceName] += \$c.CookedValue / 60 } else { \$t += \$c.CookedValue / 60 } } }; \$v = \$by.Values | Sort-Object; 'total {0:N1}%  idle (<20%) {1} of {2}  least {3:N1}% {4:N1}% {5:N1}%' -f \$t, (\$v | Where-Object { \$_ -lt 20 }).Count, \$v.Count, \$v[0], \$v[1], \$v[2]"
}
run() { # $1 name, $2 endpoint, $3 body file or JSON, $4 waits on (lapses|moments), $5 how many it plays
  local t0=$(date +%s)
  if [ -f "$3" ]; then curl -s -m 60 -X POST "localhost:5190/$2" -H "content-type: application/json" --data-binary @"$3" > /dev/null; else curl -s -m 60 -X POST "localhost:5190/$2" -H "content-type: application/json" -d "$3" > /dev/null; fi
  sleep 75; local load=$(sample | tr -d '\r')
  sleep 5; until [ "$(count $4)" = "0" ]; do sleep 5; done
  local secs=$(( $(date +%s) - t0 ))
  echo "lanes $N  $1: $5 in ${secs} s = $(node -e "console.log((60 * $5 / $secs).toFixed(1))") a minute;  $load" | tee -a $OUT
}
node -e "const j=JSON.parse(require('fs').readFileSync('.tmp/walk/m-600.json','utf8'));j.starts=100;require('fs').writeFileSync('.tmp/walk/m-100.json',JSON.stringify(j))"
node -e "const j=JSON.parse(require('fs').readFileSync('.tmp/walk/m-fall.json','utf8'));j.starts=60;j.kinds=['outside','toward','caught','fall'];require('fs').writeFileSync('.tmp/walk/m-keep60.json',JSON.stringify(j))"
echo "lane bench $(date +%T), $(git log --oneline -1)" >> $OUT
for N in 30 28 26; do
  stop; start $N
  run "lapses" lapses .tmp/walk/m-100.json lapses 200
  run "keep" moments .tmp/walk/m-keep60.json moments 120
  SET=$(curl -s -m 60 localhost:5190/moments | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const j=JSON.parse(s);console.log(j.sets[0].set)})")
  M=$(curl -s -m 60 localhost:5190/moments/$SET | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const j=JSON.parse(s);console.log(Object.values(j.kept).reduce((a,b)=>a+b,0))})")
  echo "lanes $N  set $SET holds $M moments" | tee -a $OUT
  run "drill" drills "{\"by\":\"worker\",\"moments\":\"$SET\",\"draws\":16,\"nudge\":0.001,\"at\":\"load\"}" moments $((M * 16))
done
stop
echo "lane bench done $(date +%T)" | tee -a $OUT
