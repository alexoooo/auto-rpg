# Wait until the task's next is no longer the hub running a run; print the time and next.
while :; do
  n=$(curl -s -m 120 'localhost:5190/tasks/man-balance-feet-mxkcymzr?wait=100' | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{const j=JSON.parse(s);console.log(j.next.who+' '+j.next.say.slice(0,300))}catch{console.log('?')}})")
  case "$n" in "hub the hub is running"*|"?"*) ;; *) date; echo "$n"; break;; esac
done
