import json,subprocess,tempfile,threading,time,urllib.request,functools,base64
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
import websocket
ROOT='/workspace/audio-map'
class H(SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=ROOT));port=srv.server_port
threading.Thread(target=srv.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{port}'
res=[]
def check(n,ok,d=''):
    res.append({'check':n,'ok':bool(ok),'detail':str(d)[:300]});print(('PASS ' if ok else 'FAIL ')+n+(' | '+str(d)[:200] if d!='' else ''))
prof=tempfile.mkdtemp()
c=subprocess.Popen(['/usr/bin/google-chrome','--headless=new','--no-sandbox','--disable-gpu-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--remote-debugging-port=0','--user-data-dir='+prof,'about:blank'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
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
def js(e):
    r=cdp('Runtime.evaluate',expression=e,returnByValue=True,awaitPromise=True)
    if 'exceptionDetails' in r: return 'EXC:'+str(r['exceptionDetails'])[:200]
    return r.get('result',{}).get('value')
def wait(fn,good=bool,secs=40):
    end=time.time()+secs;v=None
    while time.time()<end:
        try: v=fn()
        except Exception: v=None
        if good(v): return v
        time.sleep(.25)
    return v
def shot(name):
    Path('/tmp/kt/'+name).write_bytes(base64.b64decode(cdp('Page.captureScreenshot',format='png')['data']))
try:
    cdp('Page.enable');cdp('Runtime.enable')
    for w,h,tag in [(390,844,'phone'),(1024,768,'tablet'),(1280,800,'board')]:
        cdp('Emulation.setDeviceMetricsOverride',width=w,height=h,deviceScaleFactor=1,mobile=(w<600))
        cdp('Page.navigate',url=base+'/knight-counting/?level=11&noreload=1&sp=1')
        ok=wait(lambda: js("!!(window.api&&api.v3)"))
        check(f'{tag}: page and test API ready',ok)
        if not ok: continue
        js("api.v3.startLevel(11)");time.sleep(1.2)
        s0=wait(lambda: js("api.v3.state()"))
        check(f'{tag}: initial state',isinstance(s0,dict) and s0.get('NT',0)>0,s0 and {k:s0[k] for k in ('NT','lap','speedNow','camDist','camFov','sp')})
        js("api.setPlaying(true)")
        js("for(let b=0;b<25;b++){for(let i=0;i<60;i++)api.v3.step(1/60);if(api.v3.state().sp>0.97)break}")
        s1=js("api.v3.state()")
        check(f'{tag}: camera pulls back and widens with speed',isinstance(s1,dict) and s1['sp']>0.9 and s1['camDist']>s0['camDist']*1.08 and s1['camFov']>s0['camFov'],
              s1 and {'sp':round(s1['sp'],3),'camDist':round(s1['camDist'],2),'camFov':round(s1['camFov'],2),'before':{'camDist':round(s0['camDist'],2),'camFov':round(s0['camFov'],2)}})
        gaps=js("(()=>{const st=api.v3.state().stars.map(s=>s.s).sort((a,b)=>a-b);const g=[];for(let i=1;i<st.length;i++)g.push(+(st[i]-st[i-1]).toFixed(1));return {min:Math.min(...g),all:g}})()")
        check(f'{tag}: star spacing present',isinstance(gaps,dict) and gaps.get('min',0)>0,gaps)
        shot(f'knight-{tag}.png')
        # difficulty ramp: the curve, and the distance actually covered per second at lap 1 vs lap 3
        curve=js("[api.v3.rampAt(1),api.v3.rampAt(2),api.v3.rampAt(9),api.v3.rampAt(30)]")
        check(f'{tag}: ramp curve 1.00/1.06/1.25 capped',isinstance(curve,list) and abs(curve[0]-1)<1e-9 and abs(curve[1]-1.06)<1e-9 and abs(curve[2]-1.25)<1e-9 and abs(curve[3]-1.25)<1e-9,curve)
        def covered(lapN):
            js("api.v3.startLevel(11);api.setPlaying(true);api.v3.tick(120,1/60);api.v3.lapSet(%d)" % lapN)
            a=js("api.v3.state().sPos");js("api.v3.tick(60,1/60)");b=js("api.v3.state().sPos");return b-a
        d1=covered(1); d3=covered(3)
        check(f'{tag}: lap 3 covers more ground than lap 1',isinstance(d3,(int,float)) and d3>d1*1.08,{'lap1':round(d1,2),'lap3':round(d3,2),'ratio':round(d3/d1,3) if d1 else None})
        js("api.v3.lapSet(1)")
finally:
    Path('/tmp/kt/result.json').write_text(json.dumps({'checks':res},ensure_ascii=False,indent=1))
    print(json.dumps({'pass':sum(1 for x in res if x['ok']),'fail':sum(1 for x in res if not x['ok'])}))
    ws.close();c.terminate();srv.shutdown()
