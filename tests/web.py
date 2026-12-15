"""Online-only tests. Run after python build.py --web with GAME_BUILD=web."""
import gzip, hashlib, json
import browser
from browser import page, run, errors, dist

def shell():
    html=(dist/'index.html').read_bytes()
    assert len(gzip.compress(html))<150000
    assert hashlib.sha256((dist.parent/'index.html').read_bytes()).hexdigest().encode() in html
    assert not any(x in html for x in [b'{{mirror}}', b'LAKE_DATA', b'FONT_DATA'])
    t=page(390,844,True)
    assert not t.locator('#launchScreen').count()
    t.wait_for_function("document.getElementById('lake').style.backgroundImage.includes('.webp')")
    t.tap('#routeMenu')
    assert t.locator('#switchSite').get_attribute('href').startswith('https://myblocks-lake.')
    assert t.locator('#offlineGame').get_attribute('href').endswith('/MyBlocks.html')
    t.wait_for_selector('#cacheStatus',timeout=12000)
    for w,h in [(320,568),(390,844),(844,390),(1280,720)]:
        t.set_viewport_size(dict(width=w,height=h))
        assert t.locator('#routes').evaluate('e=>e.scrollWidth<=e.clientWidth+1'),(w,h)
        assert t.locator('#closeRoutes').is_visible()
    t.keyboard.press('Escape')
    t.wait_for_selector('#routes',state='hidden')
    t.wait_for_function('!!navigator.serviceWorker.controller')
    t.context.set_offline(True)
    assert t.reload().from_service_worker
    t.tap('#start');t.tap('[data-mode=classic]');t.tap('#go')
    assert t.is_visible('#board')
    t.close()
    print('Web build size, links, route dialog and offline revisit OK',flush=True)

def fallback():
    t=browser.b.new_page(service_workers='block')
    t.on('pageerror',lambda error:errors.append(str(error)))
    attempts=[]
    def broken(route):
        attempts.append(route.request.url)
        route.abort()
    t.route('**/*.webp*',broken)
    t.goto(browser.url)
    t.click('#start');t.click('[data-mode=fun]');t.click('#go')
    assert t.is_visible('#board')
    t.wait_for_timeout(1750)
    assert len(attempts)==2 and attempts[-1].endswith('?retry=1'),attempts
    t.close()
    print('Background unavailable, play and single retry OK',flush=True)

def transfer():
    t=page(1280,800)
    t.evaluate("""()=>{
      const p=openLibrary(null,folio[0].draft);
      saveWork(p,'湖边一角',p);
      write('workshop',JSON.stringify(p));
      write('quest.1',JSON.stringify({best:{stars:3,steps:1,ms:100},save:new ChallengeGame(stages[0]).snapshot()}));
      for(let i=0;i<BOARDS.length;i++){
        write(slotKey('save',i,'classic'),new LakeGame(()=>{},null,i).snapshot());
        write(slotKey('save',i,'fun'),new FunGame(()=>{},null,i).snapshot());
      }
      write('stats',JSON.stringify({score:123,lines:2,level:1,games:1}));
      saveSettings();
      localStorage.setItem('unrelated','keep');
      localStorage.setItem(storagePrefix+'other','keep');
    }""")
    t.click('#routeMenu')
    with t.expect_download() as saved:t.click('#exportGame')
    original=saved.value.path().read_bytes()
    assert b'keep' not in original
    assert len(json.loads(original)['data'])==12
    t.evaluate("""()=>{
      for(const k of Object.keys(localStorage))if(k.startsWith(storagePrefix)&&!k.endsWith('other'))localStorage.removeItem(k);
      localStorage.setItem(storagePrefix+'settings','{"ghost":false}');
    }""")
    def select(value):
        t.set_input_files('#saveFile',dict(name='lake.json',mimeType='application/json',buffer=value))
    def local():
        return t.evaluate('Object.fromEntries(Object.entries(localStorage))')
    before=local()
    for bad in (b'{',b'{"format":"MyBlocks-profile-1","data":{"unrelated":"{}"}}',b'x'*1048577):
        select(bad)
        t.wait_for_function("document.getElementById('fileStatus').innerText.includes('无效')")
        assert local()==before
    select(original)
    t.wait_for_selector('#confirmTransfer')
    assert '8 局' in t.inner_text('#fileInfo') and '3 颗星' in t.inner_text('#fileInfo')
    t.click('#cancelTransfer');assert local()==before
    select(original);t.wait_for_selector('#confirmTransfer')
    t.evaluate("""localStorage.setItem(storagePrefix+'settings','{"ghost":true}')""")
    changed=local()
    t.click('#applyTransfer')
    assert '已变化' in t.inner_text('#fileStatus') and local()==changed
    t.evaluate("""()=>{
      const set=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k===storagePrefix+'quest.1')throw new DOMException('quota','QuotaExceededError');
        return set.call(this,k,v);
      };
    }""")
    select(original);t.click('#applyTransfer')
    assert '存储空间' in t.inner_text('#fileStatus') and local()==changed
    t.reload();t.click('#routeMenu')
    select(original)
    with t.expect_navigation():t.click('#applyTransfer')
    assert t.evaluate('totalStars()')==3
    assert t.evaluate("JSON.parse(load('workshop')).works[0].name")=='湖边一角'
    assert t.evaluate("allSlots.classic[0].stats.score") == 123
    assert t.evaluate("Object.values(allSlots).flat().filter(x=>x.save).length")==8
    assert local()['unrelated']==local()['my-blocks.v1.other']=='keep'
    t.close()
    print('Transfer, cancel, corrupted file, stale tab, rollback and data isolation OK',flush=True)

if __name__=='__main__':
    run([shell,fallback,transfer])
