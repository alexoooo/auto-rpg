// Temporary, unrated hub study. All comparisons leave the opponent and rules unchanged.
import { isMainThread, parentPort } from "node:worker_threads";
import { register } from "node:module";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import { workerJobs } from "../research/worker-jobs.mjs";
import { simulationWorker, defaultLanes } from "../scripts/lanes.mjs";
if (isMainThread) {
  const set = process.argv[2];
  const modes = ["stock","twins","fixed","single"];
  const pairs = (cases, arms = modes) => cases.flatMap(c => arms.map(mode=>({...c,mode})));
  const jobs = set === "screen" ? pairs([{gap:3,limit:14},{seed:858824858,limit:10,cover:true}])
    : set === "arena" ? pairs([1.25,2.5,3,5].flatMap(gap=>["left","right"].map(side=>({side,gap}))))
    : set === "dungeon" ? pairs([858824858,13,177013].map(seed=>({seed})))
    : set === "check" ? pairs([1.5,2,2.75,3.5,4,4.5].flatMap(gap=>["left","right"].map(side=>({side,gap}))),["stock","single"])
    : set === "further" ? pairs([1874131591,406861439,3164527817].map(seed=>({seed})),["stock","single"])
    : set === "cover" ? pairs([{seed:858824858,cover:true,limit:30}, {gap:3,opponent:"skeleton"}])
    : [];
  await workerJobs(jobs, { lanes: defaultLanes(), create: signal=>simulationWorker(new URL(import.meta.url),{signal}),
    message: (job,id)=>({job,id}), result: ({error,result},job)=>{
      if (error) throw new Error(error);
      console.log(JSON.stringify({...job,...result}));
    }});
} else {
  register("./navigation-observe.mjs", import.meta.url);
  await import("../tests/harness/preload-data.mjs");
  const { createDungeonRun } = await import("../src/app/node/game.ts");
  const { buildBout } = await import("../src/app/node/evaluation.ts");
  const { defaultMind, GAME } = await import("../src/app/catalog.ts");
  const { optionsOf } = await import("../src/minds/option/assembly/config.ts");
  const { DEFAULT_ENGINE, loadEngine } = await import("../src/core/physics/engines.ts");
  const { EMPTY_LOADOUT } = await import("../src/core/bodies/items/carried.ts");
  const { referenceChamber } = await import("../src/game/dungeon/reference.ts");
  const base = defaultMind("man",EMPTY_LOADOUT);
  const options = optionsOf(base,GAME.treeLookup(base));
  const single = {...base,options:options.map(o=>o.kind==="walk-to"?{...o,navigation:{kind:"visibility-navigation"}}:o)};
  const hash = () => createHash("sha256");
  async function scene(job) {
    const mind = job.mode === "single" ? single : base;
    if (job.seed) {
      const layout = referenceChamber(job.seed);
      if (job.cover) {
        layout.start = {x:12.8,z:5.65};
        layout.spawns = [{x:12.8,z:7.55}];
      }
      const run = createDungeonRun({engine:await loadEngine(DEFAULT_ENGINE),layout,seed:job.seed,
        mind: a => a.id==="hero"?mind:null, ...job.cover && {enemies:{kind:"stand"}}});
      if(run.refused) throw new Error(run.refused);
      const door=layout.doors[0];
      return { world:run.world, actor:run.hero.fighter, dispose:()=>run.dispose(), step:()=>run.step(),
        playing:()=>run.status==="playing", outcome:()=>run.status, life:()=>[run.hero.vitality,...run.enemies.map(e=>e.vitality)],
        opened:()=>door.open };
    }
    const side = job.side??"left", other = side==="left"?"right":"left";
    const opponent=job.opponent??"man";
    const {duel,world,dispose}=await buildBout({[side]:"man",[other]:opponent,gap:job.gap,
      loadouts:{left:EMPTY_LOADOUT,right:EMPTY_LOADOUT},minds:{[side]:mind,[other]:defaultMind(opponent,EMPTY_LOADOUT)}});
    return {world,actor:duel.duelists[side],dispose, step:()=>world.step(),playing:()=>!duel.verdict,
      outcome:()=>duel.verdict,life:()=>[duel.life(side),duel.life(other)]};
  }
  async function play(job) {
    const count={roots:0,edges:0,walkEdges:0,runs:0,reads:0,models:0,route:0,blockedLocal:0,detours:0,
      switches:0,local:0,visibility:0,unreachable:0,down:0,falls:0};
    const digest=hash(), trace=[], decisions=[], latency=[];
    let start, ends, active=false, tested, tick=0, nav, prevDown=false;
    const meter=globalThis.meter={
      count,live:false,
      begin(skills){ this.live=skills===tested; if(this.live)start=performance.now(); },
      finish(chosen){if(this.live&&chosen.fresh){
        latency.push(performance.now()-start);
        decisions.push([tick,chosen.set.map(r=>r.option.name(r.target)),ends]);ends=null;
      } this.live=false; },
      tree(edges,runs,opts){if(!this.live)return;
        const walks=edges.filter(e=>e.pair.option.kind==="walk");
        count.roots++;count.edges+=edges.length; count.walkEdges+=walks.length;
        count.runs+=Math.max(runs,edges.length);
        if(count.roots===1){
          const moving=opts.filter(o=>o.kind==="walk");
          count.walks=moving.length;count.sites=moving[0]?.targets.length??0;
        }
        ends=[edges.length,walks.length,Math.max(runs,edges.length),edges.filter(e=>e.pair.option.kind==="walk").map(e=>[e.runs,+e.chance.toFixed(6),+e.worth.toFixed(6)])];
      },
      route(){if(active)count.route++},
      detour(aim,router){ if(!active)return [];
        count.blockedLocal++;
        const way=router().route(aim); if(way.length)count.detours++;
        return job.mode==="twins"?way:[];
      },
    };
    const test=await scene(job);
    try {
      tested=test.actor.minded.skills;
      const carry=tested.command;
      tested.command=(view,intent,dt)=>{
        active=true;
        const requested=intent.skills?.navigation;
        if(job.mode==="fixed" && requested?.startsWith("local-navigation/")){
          intent={...intent,skills:{...intent.skills,navigation:requested.replaceAll("local-navigation","visibility-navigation")}};
        }
        const name=intent.skills?.navigation;
        if(name){if(nav&&nav!==name)count.switches++; nav=name;}
        const result=carry(view,intent,dt); active=false;
        const status=tested.report.navigation?.status;
        if(status==="unreachable")count.unreachable++;
        if(view.down)count.down++;
        if(view.down&&!prevDown)count.falls++;
        prevDown=view.down;
        if(intent.movement&&nav)count[nav.startsWith("local")?"local":"visibility"]++;
        const {x,y,z}=view.legs.centre;
        digest.update(JSON.stringify([tick,x,y,z]));
        trace.push([tick,x,y,z,requested??null,nav,status,intent.gait]);
        return result;
      };
      const before=process.threadCpuUsage();
      let life=test.life(), killed,door,last=0;
      const gaps=[];
      const interval=end=>{if(end-last>10)gaps.push([last,end]);last=end};
      while(test.playing()&&test.world.time<(job.limit??180)){
        tick=test.world.steps;
        test.step();
        const now=test.world.time, next=test.life();
        if(next.some((v,i)=>i>0&&v<life[i]))interval(now);
        life=next;
        if(job.seed&&next.slice(1).every(v=>v===0))killed??=now;
        if(test.opened?.())door??=now;
      }
      const cpu=process.threadCpuUsage(before);
      if(!killed)interval(test.world.time);
      const file=hash().update(JSON.stringify(job)).digest("hex").slice(0,14)+".json.gz";
      writeFileSync(".tmp/navigation/"+file,gzipSync(JSON.stringify({job,base,single,decisions,trace}),{level:1}));
      latency.sort((a,b)=>a-b);
      return {file,hash:digest.digest("hex"),life,killed,door,outcome:test.outcome(),seconds:test.world.time,gaps,count,
        cpu:(cpu.user+cpu.system)/1e6,p50:latency[Math.floor(latency.length*.5)],p95:latency[Math.floor(latency.length*.95)]};
    } finally { test.dispose(); }
  }
  parentPort.on("message",async ({id,job})=>{try{parentPort.postMessage({id,result:await play(job)})}catch(error){parentPort.postMessage({id,error:error.stack})}});
}
