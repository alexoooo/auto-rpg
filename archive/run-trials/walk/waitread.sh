# usage: waitread.sh <task>
T=$1
until curl -s -m 60 localhost:5190/tasks/$T | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{try{process.exit(JSON.parse(d).step==='measure'?1:0)}catch{process.exit(1)}})"; do sleep 30; done
curl -s -m 60 "localhost:5190/tasks/$T?full" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{const t=JSON.parse(d);const m=t.facts.filter(f=>f.type==='measured').at(-1);const g=k=>m.feet?.[k]?m.feet[k].mean+'±'+m.feet[k].se+'('+m.feet[k].n+')':'-';console.log(t.step,m.commit.slice(0,9),m.trials,'passed',m.passed,'down',m.down,'held',g('held'),'falls',g('falls'),'crossed',g('crossed'),'own',g('ownStubs'),'stubs',g('stubs'),'stopSteps',g('stopSteps'),'stopDistance',g('stopDistance'),'twist',g('twist'),'start',g('start'))})"
