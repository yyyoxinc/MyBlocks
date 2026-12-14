"""Browser checks for the independent design prototype, including playable proof replay."""
from browser import page, run, errors

def studio(w=390,h=844,touch=True):
    t=page(w,h,touch)
    t.evaluate("localStorage.setItem('my-blocks.v1.quest.2','untouched')")
    t.goto(t.url+'design/')
    t.evaluate("document.fonts.ready")
    return t

def solve(t,cols):
    for x in cols:
        delta=x-1-t.evaluate('run.game.p.x')
        for _ in range(abs(delta)):
            t.keyboard.press('ArrowLeft' if delta<0 else 'ArrowRight')
        t.keyboard.press('Space')
        t.wait_for_function('!run.game.busy || run.game.over')
    assert t.evaluate('run.game.outcome')=='won'

def create():
    t=studio()
    assert t.evaluate("room==='edit' && draft.queue.length===2 && !progress.proof")
    init=t.evaluate('draft')
    r=t.locator('#board').bounding_box()
    def drag(row,origin,dest):
        x,y=r['x'],r['y']+(row+.5)*r['height']/14
        t.mouse.move(x+(origin+.5)*r['width']/8,y)
        t.mouse.down();t.mouse.move(x+(dest+.5)*r['width']/8,y,steps=3);t.mouse.up()
    t.tap('[data-brush="8"]')
    drag(2,0,7)
    assert t.evaluate('draft')==init
    drag(5,1,6)
    assert t.evaluate('draft.layout[0]')=='.888888.'
    t.tap('[data-do=undo]')
    assert t.evaluate('draft')==init
    t.tap('[data-do=redo]')
    assert t.evaluate('draft.layout[0]')=='.888888.'
    t.tap('[data-do=undo]')
    t.tap('[data-add=bomb]');t.tap('[data-cut="2"]')
    assert t.evaluate('draft')==init
    t.tap('[data-do=test]')
    solve(t,[2,7])
    assert t.evaluate('progress.craft && progress.proof.length>15')
    t.tap('[data-do=takeCode]')
    code=t.input_value('#outCode')
    assert code.startswith('MB1-')
    t.reload()
    assert t.evaluate('progress.proof')==code
    t.tap('[data-brush="8"]')
    drag(6,0,2)
    assert t.evaluate('progress.proof')==''
    t.tap('[data-do=undo]')
    assert t.evaluate('progress.proof')==code
    t.tap('[data-do=presets]');t.tap('[data-size="1"]')
    assert t.evaluate('draft.size===1 && !draft.layout.length && !progress.proof')
    t.tap('[data-do=undo]')
    assert t.evaluate('draft')==init
    assert t.evaluate("localStorage.getItem('my-blocks.v1.quest.2')")=='untouched'
    t.close()
    print('design brush, stroke undo, playable proof and reload OK',flush=True)

def imports():
    t=studio(1280,720,False)
    init=t.evaluate('draft')
    t.click('button[data-room=share]');t.click('[data-do=receive]')
    t.fill('#inputCode','MB1-<img src=x>')
    t.click('[data-do=checkCode]')
    assert t.locator('#shareStatus.warning').count()==1
    assert t.locator('[data-do=guest]').count()==0
    t.click('[data-do=sampleCode]');t.click('[data-do=guest]')
    t.keyboard.press('ArrowLeft')
    before=t.evaluate('run.game.pose()')
    t.click('[data-do=replay]')
    t.wait_for_function("modal.open && run.game.over")
    assert not t.evaluate('progress.guest')
    t.click('dialog [data-do=stop]')
    assert t.evaluate('run.game.pose()')==before
    solve(t,[4])
    t.click('dialog [data-do=closet]')
    t.click('[data-skin="2"]');t.click('[data-do=wear]')
    assert t.evaluate('progress.skin===2')
    t.click('button[data-room=share]')
    code=t.input_value('#inputCode')
    t.fill('#inputCode',code+'K')
    t.click('[data-do=checkCode]')
    assert t.locator('[data-do=guest]').count()==0
    t.click('[data-do=sampleCode]')
    t.click('[data-do=clone]')
    assert t.evaluate('draft')!=init
    t.click('[data-do=undo]')
    assert t.evaluate('draft')==init
    t.reload()
    assert t.evaluate('progress.skin===2 && progress.guest')
    t.close()
    print('design incoming code, rejection, demo, manual solves and skins OK',flush=True)

def calendar():
    t=studio()
    t.tap('button[data-room=daily]')
    assert t.locator('#calendar button').count()==7
    for j in [6,5,4,4]:
        t.locator('#calendar button').nth(j).tap()
        t.tap('[data-do=dailyPlay]')
        for x,r,_ in t.evaluate('run.source.moves'):
            for _ in range(r):t.keyboard.press('ArrowUp')
            delta=x-t.evaluate('run.game.p.x')
            for _ in range(abs(delta)):t.keyboard.press('ArrowLeft' if delta<0 else 'ArrowRight')
            t.keyboard.press('Space')
            t.wait_for_function('!run.game.busy || run.game.over',timeout=6000)
        t.tap('dialog [data-do=exit]')
    assert t.locator('.calendarDay.earned').count()==3
    t.tap('button[data-room=closet]');t.tap('[data-skin="3"]');t.tap('[data-do=wear]')
    t.reload()
    assert t.evaluate('progress.skin===3 && progress.days.length===3')
    t.close()
    print('design last seven days, replay without duplication, outfit unlock OK',flush=True)

def layouts():
    for touch,sizes in [(True,[(390,844),(320,568),(375,667),(360,800),(430,932),(568,320),(667,375),
                                     (844,390),(768,1024),(820,1180),(1024,768)]),
                        (False,[(1280,720),(1366,768),(1440,900),(1920,1080),(900,800)])]:
        t=studio(*sizes[0],touch)
        for w,h in sizes:
            t.set_viewport_size(dict(width=w,height=h))
            warnings=t.evaluate("""()=>{
              const problems=[];
              function inspect(key){
                const sel='#panel>.frame,#panel .heading,#caption,.award,.swatch,.skin,.actions,.goalRow,.queue,.playInfo,.tools,header,button:not(:disabled)';
                for(const el of document.querySelectorAll(sel)){
                  const r=el.getBoundingClientRect();
                  if(!r.width||r.width*r.height===0)continue;
                  if(r.x<-.6||r.right>innerWidth+.6||el.scrollWidth-el.clientWidth>2){
                    problems.push(key+' : '+(el.dataset.do||el.id||el.className)+' '+Math.round(el.scrollWidth-el.clientWidth));
                  }
                }
                if(run&&document.documentElement.scrollHeight>innerHeight+3)problems.push(key+' vertical');
              }
              for(const key of ['edit','share','daily','closet']){
                selectRoom(key);inspect(key);
              }
              selectRoom('edit');startRun('guest',folio[13].draft,folio[13]);inspect('play');runButton('exit');
              return [...new Set(problems)];
            }""")
            if warnings:errors.append((w,h,warnings))
        t.close()
    print('design layout matrix completed',flush=True)

if __name__=='__main__':
    run([create,imports,calendar,layouts])
