import { createReadingDrive } from './drive.mjs';
const res=[];
const check=(n,ok,d='')=>{res.push({check:n,ok:!!ok,detail:String(d).slice(0,240)});console.log((ok?'PASS ':'FAIL ')+n+(d!==''?' | '+String(d).slice(0,160):''));};

function run(round, steering){
  let collected=0, phases=[];
  const drive=createReadingDrive({onPhase:p=>phases.push(p),onCount:n=>{collected=n;},onCollect:()=>{}});
  const s={pos:0,gate:{r:round,resolved:false,z:1000,hitZ:1000},playerX:0,spawnRound:-1,mode:'step',chosen:false,steered:false};
  drive.before(s,1/60);
  const plan=drive.plan();
  const stars=drive.stars.map(x=>({z:x.z,x:x.x}));
  const end=Math.max(...stars.map(x=>x.z))+600;
  for(let pos=0;pos<end;pos+=16){
    s.pos=pos;
    if(steering==='perfect'){
      const front=s.pos+1100;
      const next=stars.find(x=>x.z>=front-200);
      const target=next?next.x:0;
      s.playerX+=(target-s.playerX)*0.18;   /* قيادة سلسة كما يفعل الطفل، لا قفزًا بين المسارات */
    } else if(steering==='center'){ s.playerX+=(0-s.playerX)*0.18; }
    drive.before(s,1/60);
  }
  return {plan,stars,collected,phases};
}

const first=run(0,'perfect'), last=run(4,'perfect');
check('round 0: three stars with a wide tolerance',first.plan.count===3&&Math.abs(first.plan.tol-0.36)<1e-9,first.plan);
check('round 4: five stars with a tighter tolerance',last.plan.count===5&&Math.abs(last.plan.tol-0.24)<1e-9,last.plan);
check('star count grows with the round',last.stars.length>first.stars.length,{first:first.stars.length,last:last.stars.length});
check('a perfect line collects every star in round 0',first.collected===first.stars.length,first.collected+'/'+first.stars.length);
check('a perfect line collects every star in round 4',last.collected===last.stars.length,last.collected+'/'+last.stars.length);
const centre=run(4,'center');
check('staying in the middle misses the side stars',centre.collected<last.stars.length,centre.collected+'/'+last.stars.length);
const gaps=last.stars.slice(1).map((x,i)=>x.z-last.stars[i].z);
check('stars keep a workable gap for a lane change',Math.min(...gaps)>=1200,{gaps});
check('plan is deterministic for the same round',JSON.stringify(run(2,'perfect').plan)===JSON.stringify(run(2,'perfect').plan));
const out={checks:res};
await import('node:fs').then(fs=>fs.writeFileSync('/tmp/rr/result.json',JSON.stringify(out,null,1)));
console.log(JSON.stringify({pass:res.filter(x=>x.ok).length,fail:res.filter(x=>!x.ok).length}));
