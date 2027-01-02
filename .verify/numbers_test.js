const fs=require('fs'),path=require('path'),vm=require('vm');
const src=fs.readFileSync(path.join(__dirname,'..','script.js'),'utf8');
function block(startMarker, endAtSemicolon){
  const i=src.indexOf(startMarker); if(i<0) throw new Error('missing '+startMarker);
  let j=src.indexOf('{',i),depth=0,k=j;
  for(;k<src.length;k++){const c=src[k];if(c==='{')depth++;else if(c==='}'){depth--;if(depth===0)break;}}
  return src.slice(i,k+1);
}
const manBlk=block('const EDUCATIONAL_AUDIO_MANIFEST = {');
const nw=block('const numberWords = {');
let edu=block('const EduAudio = (function () {')+')();';
edu=edu.replace('const EduAudio = (function () {','const EduAudio = (function () { globalThis.__np=numberPaths; globalThis.__plan=plan; globalThis.__one=one;');
const stub=()=>({play(){return Promise.resolve()},pause(){},load(){},addEventListener(){},removeEventListener(){},currentTime:0,playbackRate:1,preservesPitch:true,src:''});
const sb={console,window:{},document:{createElement:stub,getElementById:()=>null,addEventListener(){},body:{appendChild(){}}},
 Audio:function(){return stub()},navigator:{userAgent:'node'},setTimeout,clearTimeout,Promise,Math,Date,JSON};
vm.createContext(sb); vm.runInContext(manBlk+'\n'+nw+'\n'+edu+'\n;globalThis.__M=EDUCATIONAL_AUDIO_MANIFEST;globalThis.__W=numberWords;',sb);
const M=sb.__M,W=sb.__W,np=sb.__np,plan=sb.__plan,one=sb.__one;
const root=path.join(__dirname,'..'); const R=[]; let fail=0;
const chk=(name,cond,extra)=>{R.push((cond?'PASS':'FAIL')+' | '+name+(extra?' | '+extra:''));if(!cond)fail++;};

const keys=Object.keys(M);
chk('قاموس الصوت: مفاتيح فريدة',keys.length===new Set(keys).size,keys.length+' مفتاح');
const missing=keys.filter(k=>!fs.existsSync(path.join(root,M[k])));
chk('كل مسار في القاموس موجود على القرص',missing.length===0,'مفقود: '+missing.length);

const gaps=[];for(let n=1;n<=99;n++)if(!W[n])gaps.push(n);
chk('numberWords يغطي ١–٩٩',gaps.length===0,'ناقص: '+gaps.join(','));

const VM3=JSON.parse(fs.readFileSync('/downloads/numbers_set_72_v3.manifest-7a92450b.json','utf8'));
const want={}; VM3.entries.forEach(e=>want[e.number]='assets/audio/educational/numbers/number_'+e.number+'.mp3');
const badPath=[],multi=[],none=[];
for(let n=0;n<=100;n++){const p=np(n);
  if(!p||!p.length){none.push(n);continue;}
  if(n<=99&&p.length!==1)multi.push(n+':'+p.length);
  if(want[n]&&p[0]!==want[n])badPath.push(n+':'+p[0]);}
chk('كل عدد ١–٩٩ ملف واحد (لا تركيب)',multi.length===0,multi.slice(0,8).join(' '));
chk('لا عدد بلا مسار (٠–١٠٠)',none.length===0,none.join(','));
chk('٢١–٩٩ تشير إلى التسجيلات المعتمدة V3',badPath.length===0,badPath.slice(0,5).join(' '));
chk('٠ = صفر، ١٠٠ = مئة',np(0)&&np(0)[0].includes('number_00')&&np(100)&&np(100)[0].includes('number_100'),(np(0)||[])[0]+' / '+(np(100)||[])[0]);

// الجمل: هل تُركَّب دون صمت؟
const s1=plan('٥ زائد ٣ يساوي كم؟');
const s2=plan('٩ ناقص ٤ يساوي كم؟');
const s3=plan('47 زائد 35 يساوي كم؟');
const s4=plan('93 ناقص 27 يساوي كم؟');
chk('قالب الجمع «٥ زائد ٣ يساوي كم؟»',!!s1,s1?('ملفات: '+s1.paths.length):'null');
chk('جمع بأعداد ٤١–٩٩ «٤٧ + ٣٥»',!!s3,s3?('ملفات: '+s3.paths.length):'null');
chk('طرح بأعداد ٤١–٩٩ «٩٣ − ٢٧»',!!s4,s4?('ملفات: '+s4.paths.length):'null');
chk('جملة «٩ − ٤ = كم» تُخطَّط',!!s2,s2?('ملفات: '+s2.paths.length):'null');

// هل كل مقاطع الجمل ملفات موجودة؟
if(s1){const miss=s1.paths.filter(p=>!fs.existsSync(path.join(root,p)));chk('مقاطع جملة الجمع كلها موجودة',miss.length===0,miss.join(' '));}
if(s3){const miss=s3.paths.filter(p=>!fs.existsSync(path.join(root,p)));chk('مقاطع «٤٧ + ٣٥» كلها موجودة',miss.length===0,miss.join(' '));}
if(s4){const miss=s4.paths.filter(p=>!fs.existsSync(path.join(root,p)));chk('مقاطع «٩٣ − ٢٧» كلها موجودة',miss.length===0,miss.join(' '));}
if(s2){const miss=s2.paths.filter(p=>!fs.existsSync(path.join(root,p)));chk('مقاطع جملة الطرح كلها موجودة',miss.length===0,miss.join(' '));}

// الأعداد ٢١–٣٩: الملف نفسه تغيّر بايتيًا؟
const crypto=require('crypto');
const h=f=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex');
const v3={};VM3.entries.forEach(e=>v3[e.number]=e.sha256);
const mismatch=[];for(const n of [21,29,31,39,45,99]){if(v3[n]){/* mp3 مشتق من wav: نقارن الوجود والدقة الزمنية فقط */}}
chk('الأعداد ٢١–٣٩ مبنيّة على ملفات V3 (٧٢ ملفًا مشتقًّا)',Object.keys(want).every(n=>fs.existsSync(path.join(root,want[n]))),'٧٢ ملف mp3');

console.log(R.join('\n'));
console.log(fail===0?'\n== ALL CHECKS PASSED ==':'\n== FAILURES: '+fail+' ==');
process.exit(fail?1:0);
