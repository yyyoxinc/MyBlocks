"""Real keyboard, touch and persistence checks for the offline campaign."""
from browser import page, run, errors, dist

def play_solution(t):
    solution=t.evaluate('game.stage.solution')
    for move in solution:
        for _ in range(move[1] if len(move)>1 else 0):
            t.keyboard.press('ArrowUp')
        delta=move[0]-1-t.evaluate('game.p.x')
        for _ in range(abs(delta)):
            t.keyboard.press('ArrowLeft' if delta<0 else 'ArrowRight')
        assert t.evaluate('game.p.x+1')==move[0]
        t.keyboard.press('Space')
        t.wait_for_function('game.over || !game.busy',timeout=5000)
    assert t.evaluate('page==="verdict" && game.stars===3'), t.evaluate('[stageId,game.moves,game.outcome,game.stars]')

def campaign():
    t=page(1280,720)
    t.click('#challenges')
    assert t.evaluate("page==='chapters' && chapter===0 && totalStars()===0")
    t.keyboard.press('PageDown')
    assert t.locator('.node:disabled').count()==10
    t.keyboard.press('PageUp')
    t.keyboard.press('ArrowRight')
    assert t.evaluate("document.activeElement.dataset.stage==='2'")
    t.keyboard.press('ArrowLeft');t.keyboard.press('Enter')
    for i in range(1,31):
        assert t.evaluate('stageId')==i and t.evaluate("page==='brief'")
        t.click('[data-do=launchQuest]')
        assert t.evaluate('game.stage.id')==i
        assert t.evaluate('game.carryStacks && game.turn===0 && game.ms<2000')
        play_solution(t)
        assert t.evaluate('totalStars()')==i*3
        assert t.evaluate('unlocked')==(i in (4,15))
        if i%10==0:print(i,'levels through menu and keyboard',i*3,'stars',flush=True)
        if i!=30:t.click('[data-do=nextQuest]')
    assert t.locator('#heading').inner_text()=='湖畔全星'
    assert t.locator('[data-do=nextQuest]').count()==0
    t.click('[data-do=chooseQuest]')
    t.click('dialog [data-do=back]')
    t.reload()
    assert t.inner_text('#homeStars')=='90/90'
    t.click('[data-do=records]')
    t.click('dialog [data-do=adventure]')
    assert t.locator('.perfect').count()==10 and t.evaluate('chapter')==2
    t.click('dialog [data-do=back]')
    assert t.evaluate('page')=='records'
    t.close()

def launch(t,i=1):
    t.click('#challenges')
    t.click(f'[data-stage="{i}"]')
    t.click('[data-do=launchQuest]')

def touch_trial():
    t=page(390,844,True)
    t.tap('#start');t.tap('[data-mode=challenge]')
    t.tap('[data-do=questRules]');t.tap('[data-do=guide]')
    assert '队列' in t.inner_text('#sheet')
    t.tap('dialog [data-do=back]');t.tap('dialog [data-do=back]')
    t.tap('[data-stage="1"]');t.tap('[data-do=launchQuest]')
    start=t.evaluate('game.pose()')
    t.tap('[data-act=soft]')
    assert t.evaluate('game.p.y')==1
    t.tap('.pieceChip.current')
    assert t.evaluate('game.pose()')==start
    t.tap('#hint');t.tap('dialog [data-do=back]')
    assert not t.evaluate('game.assisted')
    t.tap('[data-act=drop]');t.tap('[data-act=drop]')
    assert t.evaluate('game.outcome==="lost" && game.canUndo')
    t.tap('dialog [data-do=undo]')
    assert t.evaluate('game.turn===1 && game.assisted && playing()')
    t.tap('#hint')
    assert '撤回 1 步' in t.inner_text('#sheet')
    t.tap('[data-do=useHint]');t.tap('[data-do=resume]')
    assert t.evaluate('game.turn===0 && game.guide.column===6')
    t.tap('#layout');t.tap('#pause')
    t.tap('dialog [data-do=settings]')
    assert not t.locator('#speeds').count()
    t.tap('dialog [data-do=motion]');t.tap('dialog [data-do=back]')
    t.tap('dialog [data-do=help]');t.tap('dialog [data-do=guide]')
    t.tap('dialog [data-do=back]');t.tap('dialog [data-do=back]')
    assert t.evaluate("page==='pause'")
    t.tap('dialog [data-do=home]')
    t.reload();launch(t)
    assert t.evaluate('game.guide.column===6 && game.assisted && settings.rightBoard')
    t.tap('[data-act=right]');t.tap('[data-act=right]')
    # A diagonal downward swipe must preserve the last chosen column.
    rect=t.locator('#board').bounding_box()
    x=rect['x']+rect['width']/2;y=rect['y']+30
    t.mouse.move(x,y);t.mouse.down()
    t.mouse.move(x+15,y+110,steps=3);t.mouse.up()
    t.wait_for_function('game.over')
    assert t.evaluate('game.stars===2 && book[1].best.stars===2')
    t.tap('[data-do=again]')
    play_solution(t)
    assert t.evaluate('book[1].best.stars')==3
    t.tap('[data-do=again]')
    t.tap('[data-act=drop]')
    t.tap('[data-act=right]');t.tap('[data-act=right]');t.tap('[data-act=drop]')
    t.wait_for_function('game.over')
    assert t.evaluate('game.stars===1 && book[1].best.stars===3')
    t.close()
    print('touch, controls, cancel, undo after failure, hint rewind, guide restore, 1/2/3 stars OK',flush=True)

def timers():
    t=page(375,667,True)
    launch(t,8)
    t.wait_for_timeout(170)
    t.keyboard.press('p')
    paused=t.evaluate('game.ms')
    assert paused>0
    t.wait_for_timeout(230)
    assert t.evaluate('game.ms')==paused
    t.keyboard.press('p')
    t.keyboard.press('h')
    paused=t.evaluate('game.ms')
    t.wait_for_timeout(140)
    assert t.evaluate('game.ms')==paused
    t.keyboard.press('Escape')
    t.evaluate('game.tick(37000)')
    t.wait_for_function("document.querySelector('.qClock').classList.contains('urgent')")
    t.keyboard.press('r')
    t.click('dialog [data-do=back]')
    t.evaluate('game.tick(9000)')
    assert t.evaluate('game.outcome==="timeout" && book[8].save===null && !book[8].best && !game.canUndo')
    t.tap('dialog [data-do=again]')
    assert t.evaluate('game.ms<500 && game.turn===0 && !game.assisted')
    t.close()
    print('pause, prompt, countdown warning, timeout and retry OK',flush=True)

def independence():
    t=page(844,390,True)
    t.click('#start');t.click('[data-mode=fun]');t.click('#go')
    t.keyboard.press('Space');t.keyboard.press('p');t.click('dialog [data-do=home]')
    old=t.evaluate("load('fun.save.2')")
    assert old
    launch(t,5)
    t.keyboard.press('z');t.keyboard.press('ArrowLeft');t.keyboard.press('ArrowDown')
    pose=t.evaluate('game.pose()')
    t.keyboard.press('p');t.click('[data-do=chooseQuest]')
    t.click('[data-stage="6"]');t.click('[data-do=launchQuest]')
    for _ in range(4):t.keyboard.press('ArrowRight')
    t.keyboard.press('Space')
    t.wait_for_function('game.clearing.length!==0')
    t.keyboard.press('p')
    assert t.evaluate('game.busy && !game.over')
    t.reload()
    launch(t,6)
    t.wait_for_function('game.over')
    assert t.evaluate('game.stars===3 && book[6].save===null')
    t.click('[data-do=chooseQuest]')
    t.click('[data-stage="5"]');t.click('[data-do=launchQuest]')
    assert t.evaluate('game.pose()')==pose
    t.keyboard.press('c')
    assert t.evaluate('!game.assisted && !game.turn && !game.angle && !game.p.y')
    t.keyboard.press('p');t.click('dialog [data-do=home]')
    assert t.evaluate("load('fun.save.2')") == old
    t.click('#start')
    assert t.evaluate("mode==='fun' && !inQuest() && game.size===1")
    t.close()
    print('per-stage save, live chain reload, rotation, independent endless resume OK',flush=True)

def challenge_layouts():
    matrix=[(False,[(1920,1080),(1366,768),(1280,720),(1024,768),(900,800),(1024,1024)]),
            (True,[(320,568),(360,800),(375,667),(390,844),(430,932),(768,1024),(820,1180),
                   (568,320),(667,375),(844,390),(915,412),(1024,768),(900,800),(812,375)])]
    for touch,sizes in matrix:
        t=page(*sizes[0],touch)
        t.evaluate("""()=>{
          settings.motion=false;
          for(let i=1;i<31;i++)book[i].best={stars:3,steps:1,ms:13250};
        }""")
        for w,h in sizes:
            t.set_viewport_size({'width':w,'height':h})
            issues=t.evaluate("""()=>{
              const issues=[];
              function dialog(name){
                const panel=$('sheet');
                if(panel.scrollWidth>panel.clientWidth+1)issues.push(name+' x scroll');
                if(panel.scrollHeight>panel.clientHeight+1)issues.push(name+' y scroll');
              }
              function check(s){
                const nodes=[...document.querySelectorAll(s)];
                const list=nodes.map(e=>[e.id||e.className||e.dataset.act||e.dataset.do,e.getBoundingClientRect()])
                  .filter(([,r])=>r.width*r.height);
                for(let i=0;i<list.length;i++){
                  const [name,r]=list[i];
                  if(r.x<-.6||r.y<-.6||r.right>innerWidth+.6||r.bottom>innerHeight+.6)issues.push('outside '+name);
                  for(const [other,b] of list.slice(0,i)){
                    const dx=Math.min(b.right,r.right)-Math.max(b.x,r.x),dy=Math.min(b.bottom,r.bottom)-Math.max(b.y,r.y);
                    if(dx>1&&dy>1)issues.push(name+' x '+other);
                  }
                }
              }
              $('fresh').hidden=false;
              check('#home button,nav button,.identity');
              sheet('modes');dialog('modes');
              questMap();dialog('map');
              for(const id of [8,17,30]){
                selectStage(id);dialog('brief'+id);beginQuest(true);
                for(const right of [true,false]){
                  settings.rightBoard=right;syncUI();
                  check('#game button,#well,#qTitle,#qChapter,.qClock,.qGoal,.qBonus,.queueBox,.questKeys,nav button');
                  const board=$('well').getBoundingClientRect(),side=$('qGoal').getBoundingClientRect();
                  if((board.left>side.left)!==right)issues.push('wrong side');
                  if($('qQueue').querySelectorAll('canvas').length!==game.stage.queue.length)issues.push('queue');
                  for(const n of ['qTitle','qChapter','qGoal','qValue','qBonus','qExtra','qMoves','qTime']){
                    const el=$(n);
                    if(el.scrollWidth>el.clientWidth+1)issues.push(n+' x scroll');
                  }
                }
                sheet('pause');dialog('pause');sheet('settings');dialog('settings');
                home();selectStage(id);dialog('resume'+id);closeSheet();
              }
              return [...new Set(issues)];
            }""")
            if issues:errors.append(('quest',touch,w,h,issues))
        t.close()
    print('challenge layout matrix completed',flush=True)

if __name__=='__main__':
    run([campaign,touch_trial,timers,independence,challenge_layouts])
