import json,subprocess,tempfile,threading,time,urllib.request,functools
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
import websocket
class H(SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory='/workspace/audio-map'));port=srv.server_port
threading.Thread(target=srv.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{port}'
prof=tempfile.mkdtemp()
c=subprocess.Popen(['/usr/bin/google-chrome','--headless=new','--no-sandbox','--disable-gpu','--remote-debugging-port=0','--user-data-dir='+prof,'about:blank'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
f=Path(prof)/'DevToolsActivePort'
for _ in range(300):
    if f.exists(): break
    time.sleep(.05)
p2=f.read_text().splitlines()[0]
tg=json.load(urllib.request.urlopen(f'http://127.0.0.1:{p2}/json/list'))
ws=websocket.create_connection(next(t['webSocketDebuggerUrl'] for t in tg if t['type']=='page'),timeout=40,suppress_origin=True)
N=[0];errs=[]
def cdp(m,**pr):
    N[0]+=1;tok=N[0];ws.send(json.dumps(dict(id=tok,method=m,params=pr)))
    while True:
        d=json.loads(ws.recv())
        if d.get('method')=='Runtime.exceptionThrown': errs.append(str(d['params'])[:160])
        if d.get('id')==tok: return d.get('result',{})
def js(e):
    r=cdp('Runtime.evaluate',expression=e,returnByValue=True,awaitPromise=True)
    if 'exceptionDetails' in r: return 'EXC:'+str(r['exceptionDetails'])[:200]
    return r.get('result',{}).get('value')
cdp('Page.enable');cdp('Runtime.enable')
cdp('Emulation.setDeviceMetricsOverride',width=1024,height=768,deviceScaleFactor=1,mobile=False)
cdp('Page.navigate',url=base+'/index.html');time.sleep(4)
print('module',js("import('/reading-race/reading-drive.js').then(m=>typeof m.createReadingDrive).catch(e=>'ERR '+e.message)"))
print('screen',js("(()=>{try{showScreen('readingLettersRace');return {active:document.getElementById('readingLettersRace').classList.contains('active')}}catch(e){return 'ERR '+e.message}})()"))
time.sleep(2)
print('errors',len(errs),errs[:2])
ws.close();c.terminate();srv.shutdown()
