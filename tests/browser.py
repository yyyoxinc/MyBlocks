"""Run after build.py. The local server only serves the offline distribution."""
from playwright.sync_api import sync_playwright
import functools, http.server, threading, pathlib, shutil, contextlib, sys, os
root=pathlib.Path(__file__).resolve().parents[1]
version=(root/'VERSION').read_text().strip()
dist=root/'dist'/os.environ.get('GAME_BUILD','')
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass

@contextlib.contextmanager
def server():
    factory=functools.partial(Handler,directory=str(dist))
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
      const list=[...document.querySelectorAll('button:not(dialog button),#well,.details .frame, .score,#purple,.next,.keys,.identity,.brand')].map(e=>[e.id||e.className||e.dataset.act||e.dataset.do,e.getBoundingClientRect()]).filter(([,r])=>r.width*r.height);
      let issues=[];
      list.forEach(([name,r],i)=>{
        if(r.x<-.1||r.y<-.1||r.right>innerWidth+.1||r.bottom>innerHeight+.1)issues.push('offscreen '+name);
        for(const [other,b] of list.slice(0,i))if(Math.min(b.right,r.right)-Math.max(b.x,r.x)>1&&Math.min(b.bottom,r.bottom)-Math.max(b.y,r.y)>1)issues.push(name+' x '+other);
      });
      const r=document.querySelector('#well').getBoundingClientRect();
      if(r.width){
        const right=settings.rightBoard;
        if((r.x+r.width/2>innerWidth/2)!==right)issues.push('wrong board side');
        for(const el of document.querySelectorAll('.score,.next,#star')){
          const box=el.getBoundingClientRect();
          if(right?box.right>r.left:box.left<r.right)issues.push('wrong HUD side');
        }
      }
      return issues;
    }""")

def saved_home():
    # Sweep both sides of the portrait, short landscape and tablet breakpoints.
    sizes=[(round(h*r),h) for h in (320,390,500,540,541,568,600,667,720,800,900,1024,1200)
           for r in (.46,.62,.75,.95,1,1.01,1.125,1.28,1.3,1.31,1.5,1.77,2.2) if h*r>=320]
    for touch in (False,True):
        t=page(900,800,touch)
        t.click('#start');t.click('[data-mode=classic]');t.click('#go')
        t.keyboard.press('Space');t.keyboard.press('p');t.click('dialog [data-do=home]')
        assert t.is_visible('#fresh')
        t.evaluate('settings.motion=false')
        for w,h in sizes:
            t.set_viewport_size({'width':w,'height':h})
            issues=overlap(t)
            assert not issues,(touch,w,h,issues)
        t.close()
    print(len(sizes),'saved home sizes on mouse and touch OK',flush=True)

def layouts(mode="classic"):
    for touch,sets in [(False,[(1920,1080),(1440,900),(1366,768),(1280,960),(1024,768),(900,800),(1024,1024)]),
                       (True,[(390,844),(375,667),(320,568),(360,800),(430,932),(768,1024),(820,1180),(844,390),(667,375),(568,320),(1024,768),(900,800),(915,412)])]:
        t=page(*sets[0],touch)
        for play in ('menu',0,1,2,3):
            if play!='menu':
                if play:
                    t.keyboard.press('p');t.click('dialog [data-do=home]');t.click('#fresh');t.click(f'[data-mode={mode}]')
                else:t.click('#start');t.click(f'[data-mode={mode}]')
                t.click(f'[data-size="{play}"]');t.click('#go')
            for right in ([False] if play=='menu' else [False,True]):
                if t.evaluate('settings.rightBoard')!=right:t.keyboard.press('l')
                for w,h in sets:
                    t.set_viewport_size(dict(width=w,height=h))
                    issues=overlap(t)
                    if issues:errors.append(('layout',mode,touch,play,right,w,h,issues))
        t.close()
    print(mode,'layout matrix completed',flush=True)

def fun_layouts():
    layouts('fun')

def local_gravity():
    t=page(390,844,True)
    assert 'V'+version in t.title()
    assert t.evaluate('storagePrefix')=='my-blocks.v1.'
    t.tap('#start');t.tap('[data-mode=fun]');t.tap('#go')
    t.evaluate("""()=>{
      game.energy=game.capacity;
      game.cast('bolt');
      game.p.x=5;game.p.y=0;
      game.board[11][5]=3;game.board[11][4]=2;game.board[10][4]=1;
      game.board[8][4]=7;
      game.act('drop');
      game.tick(strikeTime);
      game.tick(10);sheet('pause');
    }""")
    t.reload();t.tap('#start');t.wait_for_function('!game.busy')
    upper=t.evaluate('[game.board[8][4],game.board[10][4],game.board.at(-2)[4],game.board.at(-1)[4]]')
    assert upper==[7,0,1,2],upper
    t.close()
    print(version,'lightning, fall selection and resume OK',flush=True)

def fun_mode():
    t=page(390,844,True)
    t.tap('#start');t.tap('[data-do=guide]')
    assert t.locator('.powerCard').count()==4
    t.tap('[data-do=back]');t.tap('[data-mode=fun]');t.tap('#go')
    assert t.evaluate('game instanceof FunGame && game.capacity===5')
    assert t.is_visible('#purple') and t.locator('#meter em').count()==5
    for i in range(5):t.tap('[data-act=drop]')
    assert t.inner_text('#specialText')=='奇趣 6/6'
    k=t.evaluate('game.nextPower')
    assert k in ('bomb','bolt','laser','repair')
    t.tap('[data-act=drop]')
    assert t.evaluate('game.power')==k
    t.tap('[data-act=drop]')
    t.wait_for_function('!game.busy')
    assert t.evaluate('game.target===12 && game.progress===1')
    t.evaluate('game.energy=game.capacity;update()')
    t.tap('#star')
    assert t.evaluate('page==="skills" && !playing()')
    state=t.evaluate('game.snapshot()')
    t.wait_for_timeout(120)
    assert t.evaluate('game.snapshot()')==state
    t.tap('[data-do=back]')
    assert t.evaluate('playing() && game.energy===5')
    t.keyboard.press('x');t.keyboard.press('3')
    assert t.evaluate('game.power==="laser" && game.fromSkill && !game.energy')
    t.tap('#pause');t.tap('dialog [data-do=settings]');t.tap('[data-do=range]')
    t.tap('[data-do=back]');t.tap('[data-do=home]');t.reload()
    t.tap('#start')
    assert t.evaluate('settings.ghost && !settings.range && game.power==="laser" && game.fromSkill')
    # Suspend in the middle of a deterministic two-wave chain, then continue via the home screen.
    t.evaluate("""()=>{
      game.board.forEach(row=>row.fill(0));
      game.lines=game.score=game.combo=0;
      game.board.at(-1).fill(1,1);
      game.board.at(-2).fill(1,1);
      game.board.at(-4)[0]=1;game.board.at(-5)[0]=1;
      game.p.x=1;game.p.y=0;
      game.p.y=game.landing();game.place();
      game.tick(strikeTime);game.tick(50);
      if(!game.clearing.length)throw Error('no chain');
      sheet('pause');
    }""")
    t.reload();t.tap('#start')
    t.wait_for_function('!game.busy')
    assert t.evaluate('[game.lines,game.score,game.energy]')==[2,325,0]
    assert t.inner_text('#points')=='00325'
    assert t.evaluate('game.laserWait===4')
    t.evaluate('game.energy=game.capacity;update()')
    t.tap('#star')
    assert t.is_disabled('[data-power=laser]') and '4 次' in t.inner_text('[data-power=laser]')
    t.keyboard.press('3')
    assert t.evaluate('page==="skills" && game.energy===game.capacity && game.laserWait===4')
    t.tap('[data-do=back]')
    for power in ('bomb','repair','bolt','bomb'):
        t.evaluate('game.energy=game.capacity;update()')
        t.tap('#star');t.tap(f'[data-power={power}]')
        assert t.evaluate('game.power')==power
        t.tap('[data-act=drop]');t.wait_for_function('!game.busy')
    assert t.evaluate('!game.laserWait')
    t.evaluate('game.energy=game.capacity;update()')
    t.tap('#star')
    assert t.is_enabled('[data-power=laser]')
    t.tap('[data-power=laser]')
    assert t.evaluate('game.power==="laser" && game.laserWait===4')
    t.tap('#pause');t.tap('dialog [data-do=help]');t.tap('[data-do=guide]')
    t.tap('[data-do=back]');t.tap('[data-do=back]')
    assert t.evaluate('page==="pause"')
    t.close()
    print('fun touch, preview, four skills, cancel, shortcut, guide, range toggle and mid-chain reload OK',flush=True)

def eight_slots():
    t=page(1280,720)
    for name,base in [('classic',100),('fun',200)]:
        for i in range(4):
            t.click('#fresh' if t.is_visible('#fresh') else '#start')
            t.click(f'[data-mode={name}]');t.click(f'[data-size="{i}"]');t.click('#go')
            assert t.evaluate('game.size')==i and t.evaluate('mode')==name
            assert t.is_visible('#purple')==(name=='fun')
            # Force a blocked spawn to exercise the record path, then save a different new run.
            t.evaluate("""n=>{
              game.score=n;
              game.board[0].fill(1,1);
              game.spawn();
            }""",base+i)
            assert t.evaluate('page==="end"')
            t.click('[data-do=yes]')
            t.evaluate('n=>{game.score=n}',base*10+i)
            t.keyboard.press('p');t.click('dialog [data-do=home]')
    t.reload()
    t.click('[data-do=records]')
    for name,base in [('fun',200),('classic',100)]:
        t.click(f'[data-records={name}]')
        for i in range(4):
            t.click(f'[data-size="{i}"]')
            assert int(t.inner_text('#record .result'))==base+i
            assert t.evaluate('i=>JSON.parse(slots[i].save).score',i)==base*10+i
    t.click('[data-do=back]');t.click('#start')
    assert t.evaluate('game instanceof FunGame && game.size===3 && game.score===2003')
    t.keyboard.press('p');t.click('dialog [data-do=home]')
    t.click('#fresh');t.click('[data-mode=classic]');t.click('#go')
    assert t.evaluate('!(game instanceof FunGame) && game.size===3 && game.score===1003')
    t.close()
    print('eight independent saves and records, resume and switching modes OK',flush=True)

def fun_panels():
    for w,h,touch in [(320,568,True),(375,667,True),(390,844,True),(568,320,True),(844,390,True),(1280,720,False)]:
        t=page(w,h,touch)
        problems=t.evaluate("""()=>{
          const problems=[];
          selectMode('fun');choice=0;start(true);
          for(const id of ['skills','guide','settings','records','modes']){
            sheet(id);
            const panel=$('sheet');
            if(panel.scrollHeight>panel.clientHeight+1 || panel.scrollWidth>panel.clientWidth+1)
              problems.push([id,panel.scrollHeight-panel.clientHeight,panel.scrollWidth-panel.clientWidth]);
            if(panel.querySelectorAll('button').length<1)problems.push([id,'button']);
          }
          return problems;
        }""")
        if problems:errors.append((w,h,problems))
        t.close()
    print('mode, skills, guide, settings and record panel sizes checked',flush=True)

def switch_layout():
    for w,h,touch in [(320,568,True),(390,844,True),(568,320,True),(900,800,True),(1280,720,False)]:
        t=page(w,h,touch)
        click=t.tap if touch else t.click
        assert t.get_attribute('#layout','aria-label')=='棋盘移到右侧'
        click('#layout')
        assert t.inner_text('#toast')=='棋盘在右侧'
        t.reload()
        assert t.get_attribute('#layout','aria-label')=='棋盘移到左侧'
        click('#start');click('[data-mode=classic]');click('#go')
        t.keyboard.press('Space')
        initial=t.locator('#board').bounding_box()
        state='JSON.stringify([game.board,game.score,game.p.id,game.p.x,game.next,settings.gear])'
        saved=t.evaluate(state)
        for method in ('button','keyboard','pause','button'):
            before=t.evaluate('settings.rightBoard')
            if method=='button':
                click('#layout')
            elif method=='keyboard':
                t.keyboard.press('l')
            else:
                click('#pause')
                assert t.inner_text('dialog [data-do=layout]')=='棋盘移到左侧'
                assert t.evaluate("""()=>{
                    const s=document.getElementById('sheet');
                    return s.scrollHeight<=s.clientHeight+1 && s.scrollWidth<=s.clientWidth+1
                }"""),(w,h)
                click('dialog [data-do=layout]')
            assert t.evaluate('playing()') and t.evaluate(state)==saved
            moved=t.locator('#board').bounding_box()
            assert moved['width']==initial['width'] and moved['height']==initial['height']
            assert (moved['x']<initial['x'])==before
            assert t.evaluate('settings.rightBoard')!=before
            assert not overlap(t)
        click('#pause');click('[data-do=home]');t.reload();click('#start')
        assert t.evaluate('settings.rightBoard && playing()') and t.evaluate(state)==saved
        t.close()
    print('home, toolbar, shortcut, pause switch and save/restore OK',flush=True)

def desktop():
    t=page(1366,768)
    key=t.keyboard.press
    t.context.set_offline(True)
    t.click('[data-do=records]');assert '已完成 0 局' in t.inner_text('#sheet')
    key('Escape')
    t.click('nav [data-do=help]');t.click('dialog [data-do=back]')
    t.click('[data-do=settings]');t.click('dialog [data-do=music]');key('Escape')
    assert t.evaluate('settings.music')==False
    key('Enter');key('Enter');key('Enter')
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
    assert t.evaluate('JSON.parse(game.snapshot()).board')==t.evaluate('JSON.parse(localStorage[storagePrefix+"save.2"]).board')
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
    assert t.is_visible('dialog') and t.evaluate('slots[1].stats.games')==1
    assert not t.evaluate('load("save.2")')
    t.click('dialog [data-do=home]');t.click('[data-do=records]')
    assert '已完成 1 局' in t.inner_text('#sheet')
    t.close()
    print('keyboard, offline runtime, menus, sound, restore, pause, restart, record OK',flush=True)

def touch():
    t=page(390,844,True)
    t.tap('#start');t.tap('[data-mode=classic]');t.tap('#go')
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
    t=page(1440,900);t.click('#start');t.click('[data-mode=classic]');t.click('[data-size="0"]');t.click('#go')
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
    t.evaluate('localStorage.setItem(storagePrefix+"save.2","broken")');t.reload()
    t.tap('#start');assert t.is_visible('#board')
    t.tap('#pause');t.tap('[data-do=home]')
    t.tap('#fresh');t.tap('[data-mode=classic]');t.tap('dialog [data-do=new]');t.tap('[data-do=cancel]');t.tap('[data-do=back]');t.tap('[data-do=back]')
    assert t.is_visible('#home')
    t.close()
    # Fresh blank context, no origin storage, no network. Inject standalone markup.
    t=b.new_page()
    t.set_default_timeout(2400)
    t.on('pageerror',lambda e:errors.append(str(e)))
    t.context.set_offline(True)
    t.set_content((dist/'index.html').read_text(),wait_until='load')
    t.evaluate('document.fonts.ready')
    assert t.evaluate("offlineStorage && !!document.fonts.check('12px Pixel')")
    t.keyboard.press('Enter');t.keyboard.press('Enter');t.keyboard.press('Enter');t.keyboard.press('Space');t.keyboard.press('p')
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
def presets():
    t=page(390,844,True)
    t.tap('#start');t.tap('[data-mode=classic]')
    assert t.get_attribute('[data-size="1"]','aria-pressed')=='true'
    assert t.get_attribute('[data-gear="2"]','aria-pressed')=='true'
    for i in range(1,6):
        t.tap(f'[data-gear="{i}"]')
        assert t.text_content('#rate')==['悠闲 · 0.75x','标准 · 1x','快速 · 2.5x','死亡 · 5x','启示录 · 10x'][i-1]
        assert t.get_attribute(f'[data-gear="{i}"]','aria-pressed')=='true'
    for i,(w,h) in enumerate([(8,14),(12,22),(20,36),(50,90)]):
        t.tap(f'[data-size="{i}"]')
        assert t.inner_text('#go')=='开始游戏'
        t.tap('#go')
        assert t.evaluate('[game.width,game.height]')==[w,h]
        t.tap('[data-act=drop]');t.tap('#pause')
        assert t.get_attribute('[data-gear="5"]','aria-pressed')=='true'
        assert t.text_content('#rate')=='启示录 · 10x'
        t.keyboard.press('4');assert t.text_content('#rate')=='死亡 · 5x'
        snap=t.evaluate('game.snapshot()')
        t.keyboard.press('1');assert t.evaluate('settings.gear')==1
        assert t.evaluate('game.snapshot()')==snap
        t.tap('[data-gear="5"]')
        t.tap('dialog [data-do=home]');t.tap('#fresh');t.tap('[data-mode=classic]')
    assert t.locator('.boards .hasSave').count()==4
    t.tap('[data-do=back]');t.reload()
    assert t.evaluate('settings.gear===5 && settings.size===3')
    t.tap('#fresh');t.tap('[data-mode=classic]')
    for i in [3,2,0,1]:
        t.tap(f'[data-size="{i}"]')
        assert t.inner_text('#go')=='继续游戏'
        t.tap('#go');assert t.evaluate('game.size')==i
        assert t.evaluate('game.board.flat().some(Boolean)')
        if i!=1:
            t.tap('#pause');t.tap('dialog [data-do=home]');t.tap('#fresh');t.tap('[data-mode=classic]')
    for _ in range(30):
        t.keyboard.press('Space')
        if t.is_visible('dialog'):break
    t.tap('dialog [data-do=home]');t.tap('[data-do=records]')
    for i in range(4):
        t.tap(f'[data-size="{i}"]')
        assert f'已完成 {int(i==1)} 局' in t.inner_text('#record')
    t.close()
    print('five speeds, default, live switch, four independent saves and records OK',flush=True)

def migration():
    t=page(1024,768)
    t.evaluate("""()=>{
      const old=JSON.parse(new LakeGame(()=>{},null,0).snapshot());
      old.version=1;delete old.size;old.score=127;
      localStorage.setItem(storagePrefix+'save',JSON.stringify(old));
      localStorage.setItem(storagePrefix+'stats',JSON.stringify({score:953,games:1}));
    }""")
    t.reload();t.click('[data-do=records]')
    assert '00953' in t.inner_text('#record')
    t.click('[data-do=back]');t.click('#start')
    assert t.evaluate('game.size===0 && game.score===127 && settings.gear===2')
    t.close()
    print('V1.0 mini save and score migration OK',flush=True)

def upgrade():
    t=page(390,844,True)
    t.evaluate("""()=>{
      const old=JSON.parse(new LakeGame().snapshot());
      old.size=2;old.score=275;old.board[21][11]=3;
      write('save.2',JSON.stringify(old));
      write('stats.2',JSON.stringify({score:817,games:9}));
      old.size=1;old.score=138;
      old.board=Array.from({length:18},()=>Array(10).fill(0));
      write('save.1',JSON.stringify(old));
      write('stats.1',JSON.stringify({score:912,games:3}));
      write('settings',JSON.stringify({size:2,gear:4}));
    }""")
    retired=t.evaluate('[load("save.1"),load("stats.1")]')
    t.reload()
    assert t.evaluate('settings.size===1 && settings.gear===4 && slots[1].stats.score===817')
    t.tap('#start')
    assert t.evaluate('game.width===12 && game.score===275 && game.board[21][11]===3')
    t.tap('#pause');t.tap('[data-do=home]');t.tap('#fresh');t.tap('[data-mode=classic]')
    assert t.locator('.hasSave b').all_text_contents()==['标准']
    t.tap('[data-size="2"]');t.tap('#go');t.tap('[data-act=drop]')
    assert t.evaluate('slots[2].stats.games===0 && JSON.parse(load("save.3")).size===3')
    t.evaluate('write("settings",JSON.stringify({size:1}))')
    t.reload()
    assert t.evaluate('settings.size===1 && slots[1].stats.score===817')
    assert retired==t.evaluate('[load("save.1"),load("stats.1")]')
    t.close()
    print('V1.3 12×22 save and record retained, retired 10×18 slot untouched',flush=True)

def large():
    t=page(390,844,True)
    t.tap('#start');t.tap('[data-mode=classic]')
    assert t.locator('.boards b').all_text_contents()==['迷你','标准','超阶','你确定?']
    t.tap('[data-size="3"]');t.tap('#go')
    for w,h in [(390,844),(568,320)]*2:
        if w==390:t.keyboard.press("l")
        t.set_viewport_size(dict(width=w,height=h))
        r=t.locator('#board').bounding_box()
        x,y=r['x']+r['width']/2,r['y']+.3*r['height']
        for side in [-1,1]:
            t.evaluate("""()=>{
              game.board.forEach(r=>r.fill(0));
              game.p={id:5,cells:FORMS[5],x:24,y:5};update();
            }""")
            t.mouse.move(x,y);t.mouse.down()
            t.mouse.move(x+side*(r['width']/2+1),y,steps=6)
            assert t.evaluate('game.p.x')==(0 if side<0 else 49)
            t.mouse.move(x+side*(r['width']/2+12),y+100,steps=2);t.mouse.up()
            assert t.evaluate('game.board[89].indexOf(6)')==(0 if side<0 else 49)
    t.keyboard.down('ArrowLeft');t.wait_for_function('game.p.x===0');t.keyboard.up('ArrowLeft')
    t.tap('#pause');t.tap('[data-do=home]');t.tap('#fresh');t.tap('[data-mode=classic]')
    for w,h in [(320,568),(390,844),(568,320),(667,375),(1280,720)]:
        t.set_viewport_size(dict(width=w,height=h))
        assert t.evaluate("""()=>{
          const s=document.getElementById('sheet');
          return s.scrollHeight<=s.clientHeight+1 && s.scrollWidth<=s.clientWidth+1 &&
            [...s.querySelectorAll('.boards button')].every(b=>{
              const box=b.getBoundingClientRect();
              return [...b.children].every(el=>{
                const r=el.getBoundingClientRect();
                return r.left>=box.left+3 && r.right<=box.right-3
              })
            })
        }"""),(w,h)
    t.close()
    print('50-column swipe to both walls, angled drop, hold and saved menu layouts OK',flush=True)

def guides():
    t=page(390,844,True)
    for size,width in enumerate([8,12,20,50]):
        pixels=t.evaluate("""size=>{
            choice=size;
            start(true);
            const x=Math.floor(game.width/2);
            game.p={id:5,cells:FORMS[5],x,y:1};
            const cell=board.canvas.width/game.width;
            const sample=(col,row)=>board.getImageData((col+.5)*cell,(row+.5)*cell,1,1).data.join(',');
            const draw=(enabled,ready)=>{
                settings.ghost=enabled;
                gesture=ready?{ready:true}:null;
                paintBoard(game,0,false);
                return [sample(x,5),sample(x,game.height-1),sample(x-1,5)];
            };
            return [draw(false,false),draw(true,false),draw(true,true)];
        }""",size)
        off,on,ready=pixels
        assert off[0]==on[0], (width,pixels)
        assert on[0]==ready[0] and off[2]==on[2]==ready[2]
        assert len({off[1],on[1],ready[1]})==3, (width,pixels)
    t.close()
    print('guide bands, landing ghost toggle and swipe highlight on four boards OK',flush=True)

def gestures():
    t=page(390,844,True)
    t.evaluate('''()=>{
        window.pulses=[];
        navigator.vibrate=v=>{pulses.push(v);return true}
    }''')
    t.tap('[data-do=settings]')
    assert t.get_attribute('[data-sense="1"]','aria-pressed')=='true'
    for i in [0,2,1]:
        t.tap(f'[data-sense="{i}"]')
        assert t.evaluate('settings.sensitivity')==i
    t.tap('[data-gear="5"]')
    assert t.text_content('#rate')=='启示录 · 10x'
    t.tap('[data-gear="2"]')
    t.tap('[data-do=back]');t.tap('#start');t.tap('[data-mode=classic]');t.tap('[data-size="1"]');t.tap('#go')
    r=t.locator('#board').bounding_box()
    x,y=r['x']+r['width']/2,r['y']+r['height']/4
    step=r['width']/12
    def reset():
        t.evaluate('''()=>{
            game.board.forEach(r=>r.fill(0));game.fall=0;
            game.p={id:5,cells:FORMS[5],x:5,y:1};update();
        }''')
        t.mouse.move(x,y);t.mouse.down()
    for side in [-1,1]:
        reset()
        t.mouse.move(x+side*42,y+112,steps=4)
        assert t.evaluate('gesture.ready && game.p.x===5')
        t.mouse.up()
        assert t.evaluate('game.board[21][5]===6 && gesture===null')
        reset()
        t.mouse.move(x+side*step*2,y+1,steps=3)
        t.mouse.move(x+side*(step*2+24),y+110,steps=3);t.mouse.up()
        assert t.evaluate('game.board[21].indexOf(6)')==5+side*2
    assert t.evaluate('pulses')==[12]*4
    reset()
    t.mouse.move(x+12,y+90,steps=2)
    t.keyboard.press('p');t.mouse.up()
    assert t.evaluate('!gesture && !game.board.flat().some(Boolean)')
    t.tap('dialog [data-do=settings]');t.tap('[data-do=haptics]');t.tap('[data-sense="0"]')
    t.tap('[data-do=back]');t.tap('[data-do=resume]')
    t.tap('[data-act=drop]')
    assert t.evaluate('pulses')==[12]*4
    t.reload()
    assert t.evaluate('!settings.haptics && settings.sensitivity===0')
    t.close()
    print('swipe positions, action cancellation, 10x label, preferences and haptic calls OK',flush=True)

def run(checks):
    global b,url
    with server() as url,sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=shutil.which('chromium'))
        try:
            for check in checks:
                if len(sys.argv)==1 or check.__name__ in sys.argv:check()
        finally:
            b.close()
            if errors:print(errors)
        assert not errors

if __name__=="__main__":
    run([saved_home,layouts,fun_layouts,local_gravity,fun_mode,eight_slots,fun_panels,switch_layout,desktop,touch,star,storage,fullscreen,presets,migration,upgrade,large,guides,gestures])
