const E=s=>pg.evaluate(s); const res=[];
for(const id of [2,5,13,18,24]){ await E(`__hub.openGame("colour",${id})`); await sleep(500); const R=await E('window.__colour'); const cv=await pg.$('.cl-cv'); const b=await cv.boundingBox(), k=b.width/900;
 await pg.mouse.move(b.x+20,b.y+20); await pg.mouse.down(); for(let y=20;y<350;y+=30){ await pg.mouse.move(b.x+880*k,b.y+y*k,{steps:4}); await pg.mouse.move(b.x+20*k,b.y+(y+15)*k,{steps:4}); } 
 // measure painted-red pixels outside target rect (page canvas shows paint masked by glyph)
 const out=await E(`(()=>{const c=document.querySelector('.cl-cv');const d=c.getContext('2d').getImageData(0,0,900,360).data;const R=window.__colour.R;let inside=0,outside=0;for(let y=0;y<360;y++)for(let x=0;x<900;x++){const i=(y*900+x)*4;if(d[i]>200&&d[i+1]<110&&d[i+2]<120){ (x>=R.x1-6&&x<=R.x2+6)?inside++:outside++; }}return {inside,outside}})()`);
 await pg.mouse.up(); res.push({id,word:R.word,...out}); }
return res;
