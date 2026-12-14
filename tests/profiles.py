"""Optional migration test. Pass the backed up V1.8 and V1.82 HTML files, in that order."""
import sys,shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser import server

def original(t, url, build, gear):
    def serve(route):
        route.fulfill(body=build,content_type='text/html; charset=utf-8')
    t.route(url,serve)
    t.goto(url)
    t.evaluate("""gear=>{
      for(const m of ['classic','fun'])for(let i=0;i<4;i++){
        selectMode(m);
        const g=makeGame(()=>{},null,i);
        if(m==='fun' && i===1){
          g.energy=g.capacity;
          g.cast('bolt');g.p.x=4;g.p.y=0;
          g.board[12][4]=2;g.board[12][3]=3;g.board[11][3]=5;g.board[10][8]=7;
          g.act('drop');g.tick(330);
          if(g.phase!=='gravity')throw Error('missing gravity in old build');
        }else{
          g.act('drop');g.tick(25,gear)
        }
        write(slotKey('save',i),g.snapshot());
        write(slotKey('stats',i),JSON.stringify({score:gear*100+i,games:3,lines:4,level:1}));
      }
      settings.mode='fun';settings.size=1;settings.gear=gear;settings.rightBoard=true;
      saveSettings();
    }""",gear)
    t.reload()
    t.unroute(url,serve)
    return t.evaluate('allSlots')

def upgrade(browser,url,old,trial,source):
    t=browser.new_page()
    errors=[]
    t.on('pageerror',lambda exc:errors.append(str(exc)))
    if source!='trial':
        previous=original(t,url,old,4)
    if source!='v1.8':
        experiment=original(t,url,trial,5)
    keep_trial="Object.entries(localStorage).filter(([k])=>k.startsWith('my-blocks.v1.82.')).sort()"
    before=t.evaluate(keep_trial)
    t.goto(url)
    expected=experiment if source=='trial' else previous
    assert t.evaluate('allSlots')==expected
    assert t.evaluate('settings.gear')==(5 if source=='trial' else 4)
    assert t.evaluate("settings.rightBoard && settings.mode==='fun' && settings.size===1")
    t.evaluate("""()=>{
      for(const m of ['classic','fun'])for(const [i,s] of allSlots[m].entries()){
        const g=m==='classic'?new LakeGame(()=>{},s.save,i):new FunGame(()=>{},s.save,i);
        if(g.size!==i)throw Error('lost old slot');
      }
    }""")
    t.click('#start')
    t.wait_for_function('!game.busy')
    assert t.evaluate("game.carryStacks && game.board[21][3]===3 && game.board[20][3]===5")
    # A distant floating cell belongs to a legacy full-screen collapse, never to the V1.82 trial's selection.
    assert t.evaluate('game.board[21][8]===7')==(source!='trial')
    t.keyboard.press('p');t.click('[data-do=home]')
    assert t.evaluate("JSON.parse(load('fun.save.2')).version") == 4
    assert t.evaluate(keep_trial)==before
    t.reload()
    assert t.evaluate('allSlots.classic')==expected['classic']
    assert not errors,errors
    t.close()
    print(source,'all eight slots, mid-gravity replay and isolation OK')

if __name__=='__main__':
    if len(sys.argv)!=3:raise SystemExit('usage: python tests/profiles.py v1.8.html v1.82.html')
    previous,trial=(Path(path).read_text(encoding='utf-8') for path in sys.argv[1:])
    with server() as url,sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=shutil.which('chromium'))
        for source in ['v1.8','trial','both']:upgrade(b,url,previous,trial,source)
        b.close()
