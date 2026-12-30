/* Roster: src/games/station.js STATIONS/STATION_WORD. Habitat positions: explore_scene.js SCENES.land/water_near. */
'use strict';
const paths='../assets/';
const walk=[['walk0',220],['walk1',220],['walk0',220],['walk1',220]];
const waterDuck=[['swim0',340],['swim1',340],['swim0',340],['swim1',340]];
const waterCroc=[['tail0',460],['tail1',460],['tail0',460],['tail1',460]];
const horseGallop=Array.from({length:8},(_,i)=>[i%2?'gallop1':'gallop0',140]);
const camelKneel=[['kneel1',650],['sit',1100],['kneel1',650]];
const flap=[['rise',200],['stand',200],['rise',200],['stand',200]];
const actor=(letter,id,dir,name,h)=>({letter,id,name,h,base:`${paths}stations/${dir}/${id}_`,rest:'stand',action:walk,word:'شاهد مشيه'});
const roster=[actor(1,'lion','lion','أسد',245),{letter:2,id:'duck',name:'بطة',h:240,base:`${paths}parts/duck_`,rest:'happy',action:waterDuck,word:'شاهد سباحتها'},
 {...actor(3,'croc','croc','تمساح',190),action:waterCroc,word:'شاهد ذيله'},actor(4,'fox','fox','ثعلب',220),
 {...actor(5,'camel','camel','جمل',280),action:camelKneel,word:'شاهد جلوسه'},
 {...actor(6,'horse','horse','حصان',270),action:horseGallop,word:'شاهد عَدْوَه'},actor(7,'sheep','sheep','خروف',230),actor(8,'bear','d','دب',250),actor(9,'wolf','z','ذئب',240),
 actor(15,'frog','frog','ضفدع',200),actor(16,'peacock','peacock','طاووس',260),actor(17,'deer','deer','ظبي',270),
 {...actor(18,'usfur','usfur','عصفور',220),action:flap,word:'شاهد جناحيه'},
 {...actor(26,'hudhud','hudhud','هدهد',310),action:flap,word:'شاهد جناحيه'}];
const byLetter=new Map(roster.map(a=>[a.letter,a]));
const habitat={land:{art:'stations/lion/plate.webp',items:[[1,330,640,25],[4,640,600,24],[5,1010,650,0],[6,1240,600,-32]]},water_near:{art:'stations/croc/plate.webp',items:[[2,520,520,30],[3,880,560,17],[4,800,735,18],[1,1130,745,-20]]}};
const $=id=>document.getElementById(id),tabs=$('world-tabs'),scene=$('world-scene'),all=$('world-roster'),focus=$('world-focus'),display=$('world-focus-image'),label=$('world-focus-name'),watch=$('world-watch');
const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
let selected=null,timer=null,sequence=0,active='all';
const asset=(a,f=a.rest)=>`${a.base}${f}.webp`;
const decoded=new Map();
function preload(a){if(!decoded.has(a.id)){const images=[...new Set(a.action.map(([f])=>f))].map(f=>{const im=new Image();im.src=asset(a,f);return im.decode();});decoded.set(a.id,Promise.all(images).then(()=>true,()=>{decoded.delete(a.id);return false;}));}return decoded.get(a.id);}
function pose(selection,frame=selection.a.rest){const src=asset(selection.a,frame);display.src=src;selection.image.src=src;}
function stop(){sequence++;if(timer!==null){clearTimeout(timer);timer=null;}if(selected){selected.travel?.cancel();selected.travel=null;pose(selected);}watch.disabled=false;}
function choose(a,button,image,dx){stop();selected={a,button,image,dx,travel:null};pose(selected);label.textContent=a.name;watch.hidden=false;watch.textContent=a.word;focus.hidden=false;for(const b of document.querySelectorAll('button[data-animal]'))b.dataset.selected=String(b===button);void preload(a);}
function animal(a,x,y,dx=0){const b=document.createElement('button');b.type='button';b.dataset.animal=a.id;b.setAttribute('aria-label',a.name);b.dataset.selected='false';const im=new Image();im.alt='';im.draggable=false;im.src=asset(a);const t=document.createElement('span');t.textContent=a.name;b.append(im,t);b.addEventListener('click',()=>choose(a,b,im,dx));if(x!==undefined){b.className='animal';b.style.left=`${100*x/1429}%`;b.style.top=`${100*y/804}%`;const h=Math.min(240,a.h)*Math.min(1.1,Math.max(.4,y/640));b.style.height=`${100*h/804}%`;b.style.width=`${100*h*1.12/1429}%`;b.style.zIndex=String(y);if(a.id==='croc')im.style.clipPath='inset(0 0 34% 0)';}return b;}
function render(region){stop();active=region;focus.hidden=true;selected=null;for(const t of tabs.querySelectorAll('button'))t.setAttribute('aria-pressed',String(t.dataset.region===region));scene.replaceChildren();all.replaceChildren();scene.hidden=region==='all';all.hidden=region!=='all';if(region==='all'){all.className='roster';all.append(...roster.map(a=>animal(a)));return;}const s=habitat[region];scene.className='habitat';scene.style.backgroundImage=`url("${paths}${s.art}")`;for(const [id,x,y,dx] of s.items)scene.append(animal(byLetter.get(id),x,y,dx));}
watch.addEventListener('click',async()=>{if(!selected||watch.hidden||watch.disabled)return;stop();const s=selected,token=sequence;
 watch.disabled=true;const loaded=await preload(s.a);if(token!==sequence||s!==selected)return;if(!loaded){stop();return;}
 const reduced=preference.matches;const frames=reduced?s.a.action.slice(0,2).map(([f])=>[f,600]):s.a.action;
 if(s.dx&&!reduced&&s.button.animate){const dx=s.dx*scene.clientWidth/1429;const duration=frames.reduce((n,[,ms])=>n+ms,0);s.travel=s.button.animate([{translate:'0px'},{translate:`${dx}px`},{translate:'0px'}],{duration,easing:'ease-in-out'});}
 let i=0;const step=()=>{if(sequence!==token||s!==selected)return;if(i===frames.length){stop();return;}const [f,ms]=frames[i++];pose(s,f);timer=setTimeout(step,ms);};step();
});
for(const b of tabs.querySelectorAll('button'))b.addEventListener('click',()=>{if(b.dataset.region!==active)render(b.dataset.region);});
window.addEventListener('pagehide',stop);window.addEventListener('pageshow',e=>{if(e.persisted)stop();});preference.addEventListener?.('change',stop);render('all');
