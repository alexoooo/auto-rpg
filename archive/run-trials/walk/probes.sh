# Probe each worktree named on the paces cell, one after another, waiting for each.
for n in "$@"; do
  r=$(curl -s -m 30 -X POST localhost:5190/tasks/man-balance-feet-mxkcymzr/take -H "content-type: application/json" -d '{"by":"worker"}' | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s).error??'taken')}catch{console.log(s.slice(0,200))}})")
  p=$(curl -s -m 60 -X POST localhost:5190/tasks/man-balance-feet-mxkcymzr/probe -H "content-type: application/json" -d "{\"by\":\"worker\",\"to\":\"its cell\",\"cell\":\"paces\",\"tree\":\".tmp/walk/pabl-$n\"}" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{const j=JSON.parse(s);console.log(j.error??j.next.say.slice(0,120))}catch{console.log(s.slice(0,200))}})")
  echo "$(date +%T) $n: $r; $p"
  while :; do
    w=$(curl -s -m 120 'localhost:5190/tasks/man-balance-feet-mxkcymzr?wait=100' | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s).next.who)}catch{console.log('?')}})")
    [ "$w" = "hub" ] || [ "$w" = "?" ] || break
  done
  echo "$(date +%T) $n done"; grep "probed" .tmp/walk/hub.log | tail -1 | cut -c1-400
done
