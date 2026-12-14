"""Run against a saved V1.9 HTML and optionally the V2.0 acceptance build."""
import sys,shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser import server,version

def serve_release(t, url, file):
    body=Path(file).read_bytes()
    def previous(route):
        route.fulfill(body=body,content_type='text/html; charset=utf-8')
    t.route(url,previous);t.goto(url);t.unroute(url,previous)
    t.evaluate('document.fonts.ready')

def start_campaign(t):
    assert 'V1.9' in t.title()
    t.tap('#layout')
    t.tap('#start');t.tap('[data-mode=fun]');t.tap('#go')
    t.keyboard.press('Space');t.keyboard.press('p')
    t.tap('[data-do=home]')
    t.tap('#challenges');t.tap('[data-stage="1"]');t.tap('[data-do=launchQuest]')
    t.keyboard.press('ArrowRight');t.keyboard.press('ArrowRight');t.keyboard.press('Space')
    t.wait_for_function('game.stars===3')
    t.tap('[data-do=chooseQuest]');t.tap('[data-stage="4"]');t.tap('[data-do=launchQuest]')
    t.keyboard.press('ArrowUp');t.keyboard.press('ArrowLeft');t.keyboard.press('ArrowDown')
    t.keyboard.press('p');t.tap('[data-do=home]')
    return t.evaluate("[load('fun.save.2'),load('quest.1'),load('quest.4')]")

def create_v20_work(t):
    assert 'V2.0' in t.title()
    t.tap('#workshop');host=t.locator('#atelierHost')
    host.locator('button[data-do=test]').tap()
    for key in ['ArrowLeft','ArrowLeft','Space']:t.keyboard.press(key)
    host.locator('button[data-do=undo]:enabled').wait_for()
    for key in ['ArrowRight','ArrowRight','ArrowRight','Space']:t.keyboard.press(key)
    host.locator('button[data-do=saveAfter]').tap()
    host.locator('#workName').fill('晴天')
    host.locator('button[data-do=commitName]').tap()
    host.locator('button[data-add=repair]').tap()
    assert t.evaluate("!readObject('workshop').proof && !!readObject('workshop').works[0].proof")
    host.locator('#backHome').tap()
    return t.evaluate("readObject('workshop')")

def verify(t, url, data, works):
    t.goto(url)
    assert 'V'+version in t.title()
    assert t.evaluate('settings.rightBoard && totalStars()===3')
    t.tap('#workshop')
    studio=t.locator('#atelierHost')
    if works:
        assert t.evaluate("readObject('workshop')")==works
        assert studio.locator('[data-cut]').count()==3
        studio.locator('button[data-room=shelf]').tap()
        assert '晴天' in studio.locator('.workDetail').inner_text()
        assert '已验证' in studio.locator('.workDetail').inner_text()
        studio.locator('button[data-do=openFile]').tap()
        assert studio.locator('[data-cut]').count()==2
        assert t.evaluate("readObject('workshop').proof")==works['works'][0]['proof']
        studio.locator('button[data-do=undo]').tap()
        assert t.evaluate("readObject('workshop')")==works
        studio.locator('button[data-room=edit]').tap()
        assert studio.locator('[data-cut]').count()==3
    else:
        studio.locator('[data-add=laser]').tap()
        assert t.evaluate("readObject('workshop').draft.queue.length") == 3
    studio.locator('#backHome').tap()
    assert t.evaluate("[load('fun.save.2'),load('quest.1'),load('quest.4')]")==data
    t.tap('#challenges');t.tap('[data-stage="4"]');t.tap('[data-do=launchQuest]')
    assert t.evaluate('game.p.y===1 && game.angle===1')
    t.keyboard.press('p');t.tap('[data-do=home]')
    t.tap('#start')
    assert t.evaluate("view==='game' && mode==='fun' && game.carryStacks")
    print('V1.9'+(' → V2.0 acceptance' if works else '')+' → V'+version+' real HTML upgrade, endless and campaign saves'+(', verified work and edited draft' if works else '')+' OK')

if __name__=='__main__':
    if len(sys.argv) not in [2,3]:
        raise SystemExit('usage: python tests/upgrade_workshop.py v1.9.html [v2.0.html]')
    with server() as url,sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=shutil.which('chromium'))
        for older in [None]+sys.argv[2:]:
            t=b.new_page(has_touch=True,is_mobile=True,viewport={'width':390,'height':844})
            t.set_default_timeout(5400)
            errors=[]
            t.on('pageerror',lambda error:errors.append(str(error)))
            serve_release(t,url,sys.argv[1])
            existing=start_campaign(t)
            assert all(existing)
            works=None
            if older:
                serve_release(t,url,older)
                works=create_v20_work(t)
            verify(t,url,existing,works)
            assert not errors,errors
            t.close()
        b.close()
