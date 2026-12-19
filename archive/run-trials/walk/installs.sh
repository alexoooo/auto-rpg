cd /c/Users/ostro/RustroverProjects/auto-rpg
T=man-balance-push-mxmiut2u
w(){ until [ "$(curl -s -m 120 "localhost:5190/tasks/$T?wait=100" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s).next?.who)}catch{console.log('?')}})")" != "hub" ]; do :; done; }
w
for r in envelope run-envelope stops; do
  curl -s -m 60 -X POST localhost:5190/tasks/$T/take -H "content-type: application/json" -d '{"by":"worker"}' >/dev/null
  curl -s -m 120 -X POST localhost:5190/tasks/$T/run -H "content-type: application/json" -d "{\"by\":\"worker\",\"run\":\"$r\"}" | head -c 160; echo
  w; date; grep "$T" .tmp/walk/hub.log | tail -1 | cut -c1-400
done
