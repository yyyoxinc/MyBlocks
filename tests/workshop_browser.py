"""Integrated editor actions in a real browser. Uses the same build as the game tests."""
from browser import page,run,errors

def open_studio(t):
    t.click('#workshop')
    s=t.locator('#atelierHost')
    s.locator('#bench').wait_for()
    assert t.evaluate("view==='studio'")
    return s

def go(s,action,dialog=False):
    selector=('dialog ' if dialog else '')+f'button[data-do="{action}"]:visible'
    s.locator(selector).first.click()

def room(s,name):
    s.locator('button[data-room="'+name+'"]').click()

def book(t):
    return t.evaluate("readObject('workshop')")

def save(s,name,action='commitName'):
    s.locator('#workName').fill(name)
    go(s,action,True)

def drop(t,s,offset=0):
    for _ in range(abs(offset)):
        t.keyboard.press('ArrowLeft' if offset<0 else 'ArrowRight')
    t.keyboard.press('Space')
    t.wait_for_function("""()=>{
      const host=$('atelierHost').shadowRoot;
      return host.querySelector('dialog[open]')||host.querySelector('.playCount')?.innerText.includes('1 /')&&!host.querySelector('[data-do=center]').disabled;
    }""",timeout=5500)

def draw(t,s,row,low,high,w=8,h=14):
    r=s.locator('#board').bounding_box()
    def cell(i):return (r['x']+(i+.5)*r['width']/w,r['y']+(row+.5)*r['height']/h)
    t.mouse.move(*cell(low));t.mouse.down()
    t.mouse.move(*cell(high),steps=3);t.mouse.up()

def editor():
    t=page(390,844,True)
    s=open_studio(t)
    go(s,'presets');s.locator('[data-size="0"]').click()
    assert s.locator('[data-do=test]').is_disabled()
    small=s.locator('#board').bounding_box()['width']
    go(s,'zoom')
    assert s.locator('#board').bounding_box()['width']>small*1.45
    assert not s.locator('#rooms').is_visible()
    draw(t,s,4,2,6)
    assert book(t)['draft']['layout'][0]=='..22222.'
    go(s,'undo')
    draw(t,s,13,0,7)
    assert book(t)['draft']['layout']==['22222222']
    assert '倒数第 1 行' in s.locator('.footRow .warning').text_content()
    s.locator('[data-brush="0"]').tap();draw(t,s,13,3,3)
    go(s,'zoom')
    assert book(t)['draft']['layout']==['222.2222']
    go(s,'test')
    t.keyboard.press('ArrowDown')
    t.keyboard.press('c')
    drop(t,s)
    assert book(t)['proof'].startswith('MB1-')
    go(s,'saveAfter')
    save(s,'一线天')
    assert book(t)['works'][0]['name']=='一线天'
    assert book(t)['works'][0]['proof']==book(t)['proof']
    go(s,'swap');assert t.evaluate('settings.rightBoard')
    assert s.locator('#board').bounding_box()['x']>180
    go(s,'home')
    assert t.evaluate("view==='home' && settings.rightBoard")
    t.reload();s=open_studio(t)
    assert '已通过' in s.locator('.plan').inner_text()
    s.locator('[data-add=bomb]').click()
    assert not book(t)['proof'] and book(t)['works'][0]['proof']
    t.keyboard.press('Control+z')
    assert book(t)['proof']
    go(s,'clear')
    t.keyboard.press('Control+s')
    go(s,'copySave',True)
    assert len(book(t)['works'])==2
    assert book(t)['works'][0]['name']!='一线天'
    assert book(t)['works'][1]['draft']['layout']==['222.2222']
    t.close()
    print('touch drawing, precise zoom, proof, side, restore, save as and shortcuts OK',flush=True)

def shelf():
    t=page(1280,720)
    s=open_studio(t)
    go(s,'test')
    drop(t,s,-2);drop(t,s,3)
    assert '验证成功' in s.locator('#heading').text_content()
    go(s,'saveAfter')
    save(s,'心愿湖')
    room(s,'shelf')
    go(s,'duplicate');save(s,'心愿湖')
    assert '同名' in s.locator('#nameNote').text_content()
    save(s,'<b>小船 & 雨</b>')
    assert not s.locator('.workText b b').count()
    assert '<b>小船 & 雨</b>' in s.locator('.catalogue').text_content()
    go(s,'rename');save(s,'倒影')
    go(s,'remove');go(s,'close',True)
    assert len(book(t)['works'])==2
    go(s,'remove');go(s,'removeConfirmed',True)
    assert len(book(t)['works'])==1 and book(t)['trash']['name']=='倒影'
    t.reload();s=open_studio(t);room(s,'shelf')
    go(s,'recover')
    assert len(book(t)['works'])==2 and book(t)['trash'] is None
    for name in ['三','四','五']:
        go(s,'duplicate');save(s,name)
    go(s,'newer')
    assert '心愿湖' in s.locator('.catalogue').text_content()
    go(s,'older')
    assert '五' in s.locator('.catalogue').text_content()
    go(s,'openFile')
    s.locator('[data-add="1"]').click()
    go(s,'save');save(s,'第五关')
    assert len(book(t)['works'])==5 and book(t)['works'][0]['name']=='第五关'
    assert not book(t)['works'][0]['proof']
    room(s,'shelf');go(s,'playFile')
    drop(t,s,-2);drop(t,s,3)
    assert book(t)['works'][0]['proof']
    go(s,'exit',True)
    t.keyboard.press('Escape');t.keyboard.press('Escape')
    assert t.evaluate("view==='home'")
    t.close()
    print('named library, duplicate protection, escaping, deletion recovery, pagination and replay OK',flush=True)

def tools():
    t=page(375,667,True)
    s=open_studio(t)
    go(s,'presets');s.locator('[data-size="1"]').click()
    assert '12' in s.locator('#caption').text_content()
    go(s,'zoom')
    s.locator('[data-brush="8"]').tap()
    draw(t,s,4,0,11,12,22)
    assert book(t)['draft']['layout'][0]=='8'*12
    s.locator('#board').focus()
    t.keyboard.press('ArrowLeft');t.keyboard.press('Space')
    assert book(t)['draft']['layout'][-1][4]=='8'
    t.keyboard.press('Escape')
    assert t.evaluate("view==='studio'")
    go(s,'clear')
    for p in ['laser','1','bomb','0','6','3','4']:s.locator(f'[data-add="{p}"]').tap()
    assert s.locator('[data-add="repair"]').is_disabled()
    s.locator('#rule').select_option('gems')
    go(s,'more')
    assert book(t)['draft']['goal']==['gems',2]
    assert '2 颗' in s.locator('.footRow .warning').text_content()
    assert s.locator('[data-do=test]').is_disabled()
    queue=book(t)['draft']['queue']
    a=s.locator('[data-cut="1"]').bounding_box();b=s.locator('[data-cut="4"]').bounding_box()
    t.mouse.move(a['x']+a['width']/2,a['y']+a['height']/2);t.mouse.down()
    t.mouse.move(b['x']+b['width']/2,b['y']+b['height']/2,steps=5);t.mouse.up()
    change=queue[:];change.insert(4,change.pop(1))
    assert book(t)['draft']['queue']==change
    go(s,'undo')
    assert book(t)['draft']['queue']==queue
    s.locator('[data-cut="2"]').focus()
    t.keyboard.press('Alt+ArrowRight')
    assert book(t)['draft']['queue'][3]==1
    s.locator('[data-cut="3"]').tap()
    assert len(book(t)['draft']['queue'])==7
    t.reload();s=open_studio(t)
    assert s.locator('[data-cut]').count()==7
    t.close()
    print('12-column pen, keyboard painting, limits, goals, pointer and keyboard reordering OK',flush=True)

def isolation():
    t=page(390,844,True)
    t.click('#start');t.click('[data-mode=classic]');t.click('#go')
    t.keyboard.press('Space');t.keyboard.press('p');t.click('dialog [data-do=home]')
    t.click('#challenges');t.click('[data-stage="5"]');t.click('[data-do=launchQuest]')
    t.keyboard.press('ArrowLeft');t.keyboard.press('p');t.click('dialog [data-do=home]')
    before=t.evaluate("[load('save.2'),load('quest.5')]")
    assert all(before)
    s=open_studio(t)
    go(s,'save');save(s,'隔离检查')
    go(s,'test');t.keyboard.press('p');go(s,'resume',True)
    t.evaluate("window.dispatchEvent(new Event('blur'))")
    assert s.locator('dialog[open]').count()
    go(s,'resume',True)
    go(s,'exit');go(s,'home')
    assert t.evaluate("[load('save.2'),load('quest.5')]")==before
    t.click('#start')
    assert t.evaluate('view==="game" && !inQuest()')
    t.close()
    print('existing slots, campaign save and focus events isolated OK',flush=True)

def workshop_layouts():
    sizes=[(True,[(320,568),(360,800),(375,667),(390,844),(414,896),(430,932),(768,1024),(820,1180),
                  (568,320),(667,375),(844,390),(915,412),(1024,768),(900,800)]),
           (False,[(1920,1080),(1366,768),(1280,720),(1024,768),(900,800),(1024,1024)])]
    for touch,matrix in sizes:
        t=page(*matrix[0],touch)
        s=open_studio(t)
        go(s,'presets');s.locator('[data-index="13"]').click()
        for k in ['bolt','repair']:s.locator('[data-add="'+k+'"]').click()
        go(s,'save');save(s,'星光满舷和湖边小屋里发光的许愿星')
        room(s,'shelf')
        for n in range(4):
            go(s,'duplicate');save(s,'星光满舷和湖边小屋的许愿星 '+str(n))
        room(s,'edit')
        for w,h in matrix:
            t.set_viewport_size(dict(width=w,height=h))
            warnings=t.evaluate("""()=>{
              const root=$('atelierHost').shadowRoot,bench=root.getElementById('bench');
              const trigger=s=>root.querySelector(s).click(),go=a=>trigger('[data-do="'+a+'"]');
              const tab=key=>trigger('button[data-room="'+key+'"]');
              const issues=[];
              function check(name){
                const q=s=>root.querySelector(s),shown=e=>e.getBoundingClientRect().width>0;
                const right=settings.rightBoard;
                const br=q('#board').getBoundingClientRect();
                if(!br.width||!br.height)issues.push(name+' no board');
                if(innerHeight<=590&&innerWidth>=540&&innerWidth>innerHeight){
                  // A long tool rail must not push any part of the board below the fold.
                  const edge=q('#easel').getBoundingClientRect();
                  if(edge.y<-.5||edge.bottom>innerHeight+.5)issues.push(name+' board clipped');
                  if(name!=='play'&&name!=='zoom'){
                    bench.scrollTop=bench.scrollHeight;
                    const after=q('#board').getBoundingClientRect();
                    if(after.y<-.5||after.bottom>innerHeight+.5)issues.push(name+' board scrolled out');
                    bench.scrollTop=0;
                  }
                }
                if(bench.scrollWidth>innerWidth+1)issues.push(name+' hscroll '+bench.scrollWidth);
                if(name==='play'&&bench.scrollHeight>innerHeight+2)issues.push(name+' vscroll '+(bench.scrollHeight-innerHeight));
                if(name==='zoom'&&innerHeight>innerWidth&&innerWidth<681&&bench.scrollHeight>innerHeight+2)issues.push(name+' vscroll '+(bench.scrollHeight-innerHeight));
                if(name==='edit'&&innerHeight>innerWidth&&innerWidth<500&&q('[data-do=test]').getBoundingClientRect().bottom>innerHeight+2)
                  issues.push(name+' button below '+Math.ceil(q('[data-do=test]').getBoundingClientRect().bottom-innerHeight));
                const blocks=[...root.querySelectorAll('header,#rooms,#easel,#panel>.frame,#foot')].filter(shown);
                for(let i=0;i<blocks.length;i++){
                  const a=blocks[i].getBoundingClientRect();
                  for(const el of blocks.slice(0,i)){
                    const b=el.getBoundingClientRect();
                    if(Math.min(a.right,b.right)-Math.max(a.x,b.x)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>1)
                      issues.push(name+' '+(blocks[i].id||blocks[i].className)+' overlaps '+(el.id||el.className));
                  }
                }
                if(name!=='zoom'){
                  const side=q('#panel>.frame').getBoundingClientRect();
                  if((side.x<br.x)!==right)issues.push(name+' wrong side');
                }
                for(const el of root.querySelectorAll('#rooms,#panel .heading,#panel>.frame,header,button,.tools,.goalRow,.queue,.stepper,.palette')){
                  if(!shown(el))continue;
                  if(el.scrollWidth-el.clientWidth>2)
                    issues.push(name+' '+(el.dataset.do||el.id||el.className)+' overflow '+(el.scrollWidth-el.clientWidth));
                }
              }
              for(const right of [false,true]){
                if(settings.rightBoard!==right)go('swap');
                check('edit');go('zoom');check('zoom');go('zoom');
                go('test');check('play');go('exit');
                tab('shelf');check('shelf');tab('edit');
              }
              return [...new Set(issues)];
            }""")
            if warnings:errors.append((w,h,warnings))
        t.close()
    print('integrated workshop layouts and both sides checked',flush=True)

def interrupted_input():
    t=page(390,844,True)
    s=open_studio(t)
    def press_on(node):
        r=node.bounding_box()
        t.mouse.move(r['x']+r['width']/2,r['y']+r['height']/2)
        t.mouse.down()
    s.locator('[data-add=laser]').tap()
    queue=book(t)['draft']['queue']
    press_on(s.locator('[data-cut="2"]'))
    t.mouse.move(10,10,steps=3)
    t.evaluate("window.dispatchEvent(new Event('blur'))")
    t.mouse.up()
    assert book(t)['draft']['queue']==queue
    assert not s.locator('.lift,.target').count()
    s.locator('[data-cut="2"]').tap()
    assert len(book(t)['draft']['queue'])==2
    go(s,'presets');s.locator('[data-size="0"]').tap()
    draw(t,s,13,1,7)
    go(s,'test')
    press_on(s.locator('.actions [data-do=left]'))
    t.wait_for_timeout(600)
    t.mouse.up()
    s.locator('.actions [data-do=drop]').tap()
    s.locator('dialog[open]').wait_for()
    assert '验证成功' in s.locator('#heading').text_content()
    go(s,'restart',True)
    for _ in range(2):s.locator('.actions [data-do=left]').tap()
    s.locator('.actions [data-do=drop]').tap()
    s.locator('dialog[open]').wait_for()
    assert '再试一次' in s.locator('#heading').text_content()
    go(s,'undo',True)
    for _ in range(3):s.locator('.actions [data-do=left]').tap()
    s.locator('.actions [data-do=drop]').tap()
    s.locator('dialog[open]').wait_for()
    assert '验证成功' in s.locator('#heading').text_content()
    t.close()
    print('interrupted queue drag, hold-to-move, single taps and retry after loss OK',flush=True)

def two_tabs():
    import browser
    ctx=browser.b.new_context(viewport={'width':1024,'height':768})
    a=ctx.new_page();a.set_default_timeout(4200)
    a.on('pageerror',lambda e:errors.append(str(e)))
    a.goto(browser.url)
    b=ctx.new_page()
    b.set_default_timeout(4200)
    b.on('pageerror',lambda e:errors.append(str(e)))
    b.goto(a.url)
    first=open_studio(a);second=open_studio(b)
    go(first,'save');save(first,'晚霞')
    original=book(a)
    go(second,'home')
    assert book(b)==original
    second=open_studio(b)
    go(second,'save')
    first.locator('[data-add=bomb]').click()
    go(first,'save');save(first,'晚霞')
    save(second,'旧窗口')
    assert [w['name'] for w in book(a)['works']]==['晚霞']
    assert len(book(b)['works'][0]['draft']['queue'])==3
    go(second,'save')
    assert second.locator('[data-do=copySave]').count()==0
    save(second,'另一份')
    assert [w['name'] for w in book(a)['works']]==['另一份','晚霞']
    first.locator('[data-add=laser]').click()
    assert len(book(a)['works'])==2 and len(book(a)['draft']['queue'])==4
    room(second,'shelf')
    go(second,'rename');save(second,'另一艘船')
    assert len(book(a)['draft']['queue'])==4
    go(second,'home');go(first,'home')
    second=open_studio(b)
    assert second.locator('[data-cut]').count()==4
    go(second,'home')
    a.evaluate('book[1].best={stars:3,steps:1,ms:2400};storeStage(1)')
    b.click('#challenges');b.click('[data-stage="1"]');b.click('[data-do=launchQuest]')
    assert a.evaluate("readObject('quest.1').best.stars")==3
    ctx.close()
    print('two tabs, stale update, concurrent rename and best record preserved OK',flush=True)

def storage_limit():
    t=page(375,667,True)
    s=open_studio(t)
    go(s,'save');save(s,'持久保存')
    before=book(t)
    t.reload()
    t.evaluate("""()=>{
      Storage.prototype.setItem=()=>{throw new DOMException('quota','QuotaExceededError')};
      saveSettings();
    }""")
    s=open_studio(t)
    assert book(t)==before
    s.locator('[data-add=laser]').tap()
    go(s,'save');save(s,'暂时保留','copySave')
    assert '当前页面' in s.locator('#note').text_content()
    go(s,'home');s=open_studio(t)
    assert len(book(t)['works'])==2
    t.reload();assert book(t)==before
    t.close()
    print('quota failure, old works still readable and temporary copy isolated OK',flush=True)

if __name__=='__main__':
    run([editor,shelf,tools,isolation,interrupted_input,two_tabs,storage_limit,workshop_layouts])
