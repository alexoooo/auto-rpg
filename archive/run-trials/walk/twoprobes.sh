cd /c/Users/ostro/RustroverProjects/auto-rpg
T=man-balance-push-mxmiut2u
w(){ until [ "$(curl -s -m 120 "localhost:5190/tasks/$T?wait=100" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s).next?.who)}catch{console.log('?')}})")" != "hub" ]; do :; done; }
for f in tr-paces tr-paces-old; do
  curl -s -m 60 -X POST localhost:5190/tasks/$T/take -H "content-type: application/json" -d '{"by":"worker"}' >/dev/null
  curl -s -m 120 -X POST localhost:5190/tasks/$T/probe -H "content-type: application/json" -d @.tmp/walk/$f.json | head -c 120; echo
  w
  d=$(ls -dt .tmp/hub/$T/probe-paces-* | head -1); cp $d/trace.json .tmp/walk/$f-trace.json; cp ${d/probe-paces/drill-paces}.json .tmp/walk/$f-drill.json; echo "$f $d"
  grep "probed by worker" .tmp/walk/hub.log | tail -1 | cut -c1-200
done
date
