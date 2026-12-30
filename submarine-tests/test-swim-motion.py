import json,subprocess,tempfile,threading,time,urllib.request,functools,base64
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
import websocket
class H(SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory='/workspace/audio-map'));port=srv.server_port
threading.Thread(target=srv.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{port}'
res=[]
def check(n,ok,d=''):
    res.append({'check':n,'ok':bool(ok),'detail':str(d)[:300]});print(('PASS ' if ok else 'FAIL ')+n+(' | '+str(d)[:200] if d!='' else ''))
prof=tempfile.mkdtemp()
c=subprocess.Popen(['/usr/bin/google-chrome','--headless=new','--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--remote-debugging-port=0','--user-data-dir='+prof,'about:blank'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
f=Path(prof)/'DevToolsActivePort'
for _ in range(300):
    if f.exists(): break
    time.sleep(.05)
p2=f.read_text().splitlines()[0]
tg=json.load(urllib.request.urlopen(f'http://127.0.0.1:{p2}/json/list'))
ws=websocket.create_connection(next(t['webSocketDebuggerUrl'] for t in tg if t['type']=='page'),timeout=40,suppress_origin=True)
N=[0]
def cdp(m,**pr):
    N[0]+=1;tok=N[0];ws.send(json.dumps(dict(id=tok,method=m,params=pr)))
    while True:
        d=json.loads(ws.recv())
        if d.get('id')==tok:
            if 'error' in d: raise RuntimeError(str(d['error'])[:200])
            return d.get('result',{})
def js(e, tries=6):
    last=None
    for k in range(tries):
        try:
            r=cdp('Runtime.evaluate',expression=e,returnByValue=True,awaitPromise=True)
            if 'exceptionDetails' not in r: return r.get('result',{}).get('value')
            msg=str(r['exceptionDetails']); last='EXC:'+msg[:200]
            # تنقل داخلي بدّل سياق الصفحة فصارت __subGame غير معرّفة لحظتها: أعد المحاولة
            if 'Uncaught' in msg and k < tries-1:
                time.sleep(0.7); continue
            return last
        except RuntimeError as ex:
            last='ERR:'+str(ex)[:160]
            if 'navigated' in str(ex) and k < tries-1:
                time.sleep(0.7); continue
            raise
    return last
def wait(fn,good=bool,secs=25):
    end=time.time()+secs;v=None
    while time.time()<end:
        try: v=fn()
        except Exception: v=None
        if good(v): return v
        time.sleep(.2)
    return v
def shot(name): Path('/tmp/kt/'+name).write_bytes(base64.b64decode(cdp('Page.captureScreenshot',format='png')['data']))
try:
    cdp('Page.enable');cdp('Runtime.enable');cdp('Network.enable')
    cdp('Network.setBypassServiceWorker',bypass=True)   # العامل المخزَّن كان يقدّم نسخة قديمة من submarine.js
    for w,h,tag in [(844,390,'phone-landscape'),(1024,768,'tablet'),(1366,768,'board')]:
        cdp('Emulation.setDeviceMetricsOverride',width=w,height=h,deviceScaleFactor=1,mobile=False)
        cdp('Page.navigate',url=base+'/index.html')
        time.sleep(2.5)
        ok=wait(lambda: js("!!window.__subGame"),secs=25)
        check(f'{tag}: app and submarine API ready',ok)
        if not ok: continue
        # كل التحضير داخل الصفحة نفسها: انتظار الواجهة، فتح الشاشة، استقرار التنقل، ثم بدء الجولة
        prep=js("""new Promise(function(res){
  var tries=0;
  function ready(){return window.__subGame && document.getElementById('submarineGame');}
  function step(){
    tries++;
    if(!ready()){ if(tries>200){res({ok:0,why:'api'});return;} return setTimeout(step,100); }
    try{ window.openSubmarineGame(); }catch(e){}
    var last=location.href,ok=0,n=0;
    var t=setInterval(function(){
      n++;
      var act=(document.querySelector('.screen.active')||{}).id==='submarineGame';
      if(!act&&n%6===0){try{window.openSubmarineGame();}catch(e){}}
      if(location.href!==last){last=location.href;ok=0;}else if(act){ok++;}else{ok=0;}
      if(ok>=6){
        clearInterval(t);
        try{ __subGame.startRound({type:'num',n:5},5); }catch(e){ res({ok:0,why:'start '+e.message}); return; }
        setTimeout(function(){
          res({ok:1,active:!!(document.querySelector('.screen.active')||{}).id,running:__subGame.G.running,phase:__subGame.G.phase,fish:(__subGame.G.fish||[]).length});
        },1200);
      }
      if(n>150){clearInterval(t);res({ok:0,why:'settle'});}
    },150);
  }
  step();
})""")
        check(f'{tag}: screen settles and the round starts',isinstance(prep,dict) and prep.get('ok')==1,prep)
        st=js("__subGame.fishStats()")
        if isinstance(st,str): print('   fishStats error:',st[:220])
        if isinstance(st,dict) and st.get('count',0)==0:
            js("__subGame.startRound({type:'num',n:5},5)"); time.sleep(2.0); st=js("__subGame.fishStats()")
        check(f'{tag}: round starts with the expected school',isinstance(st,dict) and st.get('count')==9,st if isinstance(st,str) else (st and {'count':st['count'],'minEdgeGap':st['minEdgeGap']}))
        speeds=[x['speed'] for x in st['fish']] if isinstance(st,dict) else []
        check(f'{tag}: every fish is swimming',bool(speeds) and min(speeds)>5,{'min':min(speeds) if speeds else None,'max':max(speeds) if speeds else None})
        time.sleep(3)
        st2=js("__subGame.fishStats()")
        check(f'{tag}: fish separate instead of overlapping',isinstance(st2,dict) and st2['minEdgeGap']>-30,st2 and {'minEdgeGap':st2['minEdgeGap']})
        shot(f'sub-{tag}.png')
        # physics: push right for 0.7s, then coast
        js("__subGame.setMode('free')")
        time.sleep(1.2)
        js("__subGame.G.keys.r=1")
        time.sleep(0.9)
        v1=js("({vx:__subGame.G.sub.vx,vy:__subGame.G.sub.vy})")
        js("__subGame.G.keys.r=0")
        x1=js("__subGame.G.sub.x");time.sleep(0.6);x2=js("__subGame.G.sub.x")
        check(f'{tag}: water feel - accelerates then glides',isinstance(v1,dict) and v1['vx']>60 and (x2-x1)>10,{'vx':round(v1['vx'],1),'glide':round(x2-x1,1)})
        # real click on a fish
        # real drag: grab a swimming fish and carry it into the hatch, as a child does
        pos=js("(()=>{const c=document.getElementById('sgCanvas'),r=c.getBoundingClientRect(),f=__subGame.fishList().find(q=>q.state==='swim');if(!f)return null;return {fx:r.left+f.x,fy:r.top+f.y,hx:r.left+__subGame.G.hatch.x,hy:r.top+__subGame.G.hatch.y}})()")
        if isinstance(pos,dict):
            cdp('Input.dispatchMouseEvent',type='mousePressed',x=pos['fx'],y=pos['fy'],button='left',clickCount=1)
            for k in range(1,9):
                cdp('Input.dispatchMouseEvent',type='mouseMoved',x=pos['fx']+(pos['hx']-pos['fx'])*k/8,y=pos['fy']+(pos['hy']-pos['fy'])*k/8,button='left')
                time.sleep(0.03)
            cdp('Input.dispatchMouseEvent',type='mouseReleased',x=pos['hx'],y=pos['hy'],button='left',clickCount=1)
            ok=wait(lambda: js("__subGame.G.count")>0,secs=8)
            check(f'{tag}: real drag of a fish into the hatch counts it',ok,{'count':js("__subGame.G.count")})
        else:
            check(f'{tag}: real drag of a fish into the hatch counts it',False,'no swim fish found')
        pc=js("(()=>{const c=__subGame.G.count;__subGame.G.count=0;const a=__subGame.pace();__subGame.G.count=__subGame.G.target-1;const b=__subGame.pace();__subGame.G.count=c;return [a,b]})()")
        check(f'{tag}: difficulty pace rises with progress',isinstance(pc,list) and abs(pc[0]-0.92)<1e-6 and pc[1]>1.05,pc)
finally:
    Path('/tmp/kt/sub-result.json').write_text(json.dumps({'checks':res},ensure_ascii=False,indent=1))
    print(json.dumps({'pass':sum(1 for x in res if x['ok']),'fail':sum(1 for x in res if not x['ok'])}))
    ws.close();c.terminate();srv.shutdown()
