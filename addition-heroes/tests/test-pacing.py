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
c=subprocess.Popen(['/usr/bin/google-chrome','--headless=new','--no-sandbox','--disable-gpu','--remote-debugging-port=0','--user-data-dir='+prof,'about:blank'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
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
            if 'error' in d: raise RuntimeError(str(d['error'])[:160])
            return d.get('result',{})
def js(e):
    r=cdp('Runtime.evaluate',expression=e,returnByValue=True,awaitPromise=True)
    if 'exceptionDetails' in r: return 'EXC:'+str(r['exceptionDetails'])[:200]
    return r.get('result',{}).get('value')
def shot(n): Path('/tmp/kt/'+n).write_bytes(base64.b64decode(cdp('Page.captureScreenshot',format='png')['data']))
try:
    cdp('Page.enable');cdp('Runtime.enable')
    for w,h,tag in [(844,390,'phone-landscape'),(1024,768,'tablet'),(1366,768,'board')]:
        cdp('Emulation.setDeviceMetricsOverride',width=w,height=h,deviceScaleFactor=1,mobile=False)
        cdp('Page.navigate',url=base+'/addition-heroes/index.html');time.sleep(2)
        ok=js("!!window.__heroes")
        check(f'{tag}: page and hook ready',ok)
        if not ok: continue
        L=js("__heroes.lanes()")
        check(f'{tag}: three lanes with questions',isinstance(L,list) and len(L)==3 and all(x['q'] for x in L),[(x['lane'],x['q'] and x['q']['key']) for x in L])
        caps=[(x['max'],x['lim'],x['q']['sum']) for x in L]
        check(f'{tag}: first questions stay inside the opening cap',all(s<=lim for m,lim,s in caps),caps)
        # answer four questions correctly in lane 3 by real clicks on the right button
        okall=True;seen=[]
        for step in range(4):
            q=js("__heroes.lanes()[2].q")
            if not q: okall=False;break
            seen.append(q['key'])
            idx=q['options'].index(q['sum'])
            pos=js(f"(()=>{{const b=document.querySelectorAll('.lane[data-lane=\"3\"] .ans')[{idx}];const r=b.getBoundingClientRect();return {{x:r.left+r.width/2,y:r.top+r.height/2}}}})()")
            if not isinstance(pos,dict): okall=False;break
            for t in ('mousePressed','mouseReleased'):
                cdp('Input.dispatchMouseEvent',type=t,x=pos['x'],y=pos['y'],button='left',clickCount=1)
            time.sleep(1.15)
        st=js("__heroes.lanes()[2]")
        check(f'{tag}: real clicks advance the third lane',okall and isinstance(st,dict) and st['correct']>=4,st and {'correct':st['correct'],'lim':st['lim']})
        check(f'{tag}: difficulty cap widens with progress',isinstance(st,dict) and st['lim']>caps[2][1],{'start':caps[2][1],'now':st and st['lim']})
        check(f'{tag}: no repeated question inside the lane',len(set(seen))==len(seen),seen)
        shot(f'heroes-{tag}.png')
finally:
    Path('/tmp/kt/heroes-result.json').write_text(json.dumps({'checks':res},ensure_ascii=False,indent=1))
    print(json.dumps({'pass':sum(1 for x in res if x['ok']),'fail':sum(1 for x in res if not x['ok'])}))
    ws.close();c.terminate();srv.shutdown()
