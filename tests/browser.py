"""Run after build.py. The local server only serves the offline distribution."""
from playwright.sync_api import sync_playwright
import functools, http.server, threading, pathlib, shutil, contextlib, sys
root=pathlib.Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass

@contextlib.contextmanager
def server():
    factory=functools.partial(Handler,directory=str(root/'dist'))
    with http.server.ThreadingHTTPServer(('127.0.0.1',0),factory) as srv:
        threading.Thread(target=srv.serve_forever,daemon=True).start()
        try:yield 'http://127.0.0.1:%s/'%srv.server_port
        finally:srv.shutdown()

errors=[]
def page(w,h,touch=False):
    t=b.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch)
    t.on('pageerror',lambda error:errors.append(str(error)))
    t.on('request',lambda req:errors.append(req.url) if not req.url.startswith(url) and not req.url.startswith('data:') else None)
    t.set_default_timeout(2800)
    t.goto(url)
    t.evaluate('document.fonts.ready')
    return t

def overlap(t):
    # Check all visible primary controls and playfield, including portrait and split panes.
    return t.evaluate("""()=>{
      const list=[...document.querySelectorAll('button:not(dialog button),#well,.details .frame, .score,.next,.keys,.identity,.brand')].map(e=>[e.id||e.className||e.dataset.act||e.dataset.do,e.getBoundingClientRect()]).filter(([,r])=>r.width*r.height);
      let issues=[];
      list.forEach(([name,r],i)=>{
        if(r.x<-.1||r.y<-.1||r.right>innerWidth+.1||r.bottom>innerHeight+.1)issues.push('offscreen '+name);
        for(const [other,b] of list.slice(0,i))if(Math.min(b.right,r.right)-Math.max(b.x,r.x)>1&&Math.min(b.bottom,r.bottom)-Math.max(b.y,r.y)>1)issues.push(name+' x '+other);
      });
      return issues;
    }""")

def layouts():
    for touch,sets in [(False,[(1920,1080),(1440,900),(1366,768),(1280,960),(1024,768),(900,800),(1024,1024)]),
                       (True,[(390,844),(375,667),(320,568),(360,800),(430,932),(768,1024),(820,1180),(844,390),(667,375),(568,320),(1024,768),(900,800),(915,412)])]:
        t=page(*sets[0],touch)
        for play in (False,True):
            if play:t.click('#start')
            for w,h in sets:
                t.set_viewport_size(dict(width=w,height=h))
                issues=overlap(t)
                if issues:errors.append(('layout',touch,play,w,h,issues))
        t.close()
    print('layout matrix completed',flush=True)

def desktop():
    t=page(1366,768)
    key=t.keyboard.press
    t.context.set_offline(True)
    t.click('[data-do=records]');assert '已完成 0 局' in t.inner_text('#sheet')
    key('Escape')
    t.click('nav [data-do=help]');t.click('dialog [data-do=back]')
    t.click('[data-do=settings]');t.click('dialog [data-do=music]');key('Escape')
    assert t.evaluate('settings.music')==False
    key('Enter')
    assert t.is_visible('#board')
    t.wait_for_function("audio?.state==='running'")
    key('m');assert t.evaluate('settings.muted')
    key('m');key('ArrowDown');assert t.inner_text('#points')=='00001'
    x=t.evaluate('game.p.x');key('ArrowLeft');assert t.evaluate('game.p.x')==x-1
    key('ArrowRight');key('ArrowUp');key('z');key('Space')
    assert int(t.inner_text('#points'))>1
    key('p');snap=t.evaluate('game.snapshot()')
    t.wait_for_timeout(120);assert snap==t.evaluate('game.snapshot()')
    t.click('dialog [data-do=settings]');t.click('[data-do=ghost]');key('Escape')
    assert t.inner_text('#heading')=='已暂停'
    t.click('dialog [data-do=home]');assert t.inner_text('#start')=='继续游戏'
    t.context.set_offline(False);t.reload();t.click('#start')
    assert t.evaluate('JSON.parse(game.snapshot()).board')==t.evaluate('JSON.parse(localStorage["my-blocks.v1.save"]).board')
    assert not t.evaluate('settings.ghost')
    key('r');key('Escape');assert not t.is_visible('dialog')
    key('Escape');assert t.is_visible('dialog'),"Esc should pause"
    t.click('dialog [data-do=new]');t.click('[data-do=yes]')
    assert int(t.inner_text('#points'))==0
    t.evaluate('window.dispatchEvent(new Event("blur"))')
    assert t.inner_text('#heading')=='已暂停'
    t.click('[data-do=resume]')
    for i in range(30):
        key('Space')
        if t.is_visible('dialog'):break
    assert t.is_visible('dialog') and t.evaluate('stats.games')==1
    assert not t.evaluate('load("save")')
    t.click('dialog [data-do=home]');t.click('[data-do=records]')
    assert '已完成 1 局' in t.inner_text('#sheet')
    t.close()
    print('keyboard, offline runtime, menus, sound, restore, pause, restart, record OK',flush=True)

def touch():
    t=page(390,844,True)
    t.tap('#start')
    x=t.evaluate('game.p.x')
    t.tap('[data-act=left]');assert t.evaluate('game.p.x')==x-1
    t.tap('[data-act=right]');t.tap('[data-act=soft]')
    assert int(t.inner_text('#points'))==1
    t.tap('[data-act=drop]');assert t.evaluate('game.board.flat().some(Boolean)')
    t.tap('#pause');t.tap('[data-do=resume]');t.tap('#board')
    r=t.locator('#board').bounding_box()
    x=r['x']+r['width']/2;y=r['y']+r['height']/3
    t.mouse.move(x,y);t.mouse.down();t.mouse.move(x+60,y,steps=3);t.mouse.up()
    assert t.evaluate('game.p.x')>=4
    score=int(t.inner_text('#points'))
    t.mouse.move(x,y);t.mouse.down();t.mouse.move(x,y+120,steps=2);t.mouse.up()
    assert int(t.inner_text('#points'))>score
    t.close()
    print('touch pad, board drag, quick swipe OK',flush=True)

def star():
    t=page(1440,900);t.click('#start')
    t.evaluate("""()=>{
      game.energy=3;game.board[13].fill(2);game.board[13][3]=0;
      game.p={x:3,y:0,id:5,cells:FORMS[5]};game.next=0;update()
    }""")
    t.keyboard.press('Space')
    t.wait_for_function('game.energy===4')
    assert t.inner_text('#lines')=='01'
    t.click('#star');assert t.evaluate('game.energy===0 && game.p.id===5')
    t.close()
    print('line animation, star and UI counters OK',flush=True)
def storage():
    t=page(390,844,True)
    t.evaluate('localStorage.setItem("my-blocks.v1.save","broken")');t.reload()
    t.tap('#start');assert t.is_visible('#board')
    t.tap('#pause');t.tap('[data-do=home]')
    t.tap('#fresh');t.tap('[data-do=cancel]')
    assert t.is_visible('#home')
    t.close()
    # Fresh blank context, no origin storage, no network. Inject standalone markup.
    t=b.new_page()
    t.set_default_timeout(2400)
    t.on('pageerror',lambda e:errors.append(str(e)))
    t.context.set_offline(True)
    t.set_content((root/'dist/index.html').read_text(),wait_until='load')
    t.evaluate('document.fonts.ready')
    assert t.evaluate("offlineStorage && !!document.fonts.check('12px Pixel')")
    t.keyboard.press('Enter');t.keyboard.press('Space');t.keyboard.press('p')
    score=t.inner_text('#points')
    assert int(score)>0
    t.click('dialog [data-do=home]');t.click('#start')
    assert t.inner_text('#points')==score
    t.close()
    print('invalid save recovery, net-free HTML injection without storage OK',flush=True)

def fullscreen():
    t=page(1280,720)
    t.keyboard.press('f');t.wait_for_function('!!document.fullscreenElement')
    t.keyboard.press('f');t.wait_for_function('!document.fullscreenElement')
    t.close()
    print('full screen on/off OK',flush=True)
with server() as url,sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which('chromium'))
    try:
        for check in [layouts,desktop,touch,star,storage,fullscreen]:
            if len(sys.argv)==1 or check.__name__ in sys.argv:check()
    finally:
        b.close()
        if errors:print(errors)
    assert not errors
