"""Use only the release HTML, with networking disabled. --file needs file URL access."""
import pathlib,os,shutil,sys
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
game=root/'dist'/os.environ.get('GAME_BUILD','')/'index.html'
version=(root/'VERSION').read_text().strip()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=shutil.which('chromium'))
    context=b.new_context(offline=True,viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    t=context.new_page()
    errors=[]
    t.on('pageerror',lambda e:errors.append(str(e)))
    url=game.as_uri() if '--file' in sys.argv else 'http://127.0.0.1/index.html'
    if '--file' not in sys.argv:
        t.route(url,lambda r:r.fulfill(path=game,content_type='text/html; charset=utf-8'))
    t.on('request',lambda r:errors.append(r.url) if r.url!=url and not r.url.startswith('data:') else None)
    t.goto(url)
    assert 'V'+version in t.title()
    t.evaluate('document.fonts.ready')
    assert t.evaluate("document.fonts.check('12px Pixel')")
    t.tap('#challenges');t.tap('[data-stage="1"]');t.tap('[data-do=launchQuest]')
    t.tap('[data-act=right]');t.tap('[data-act=right]');t.tap('[data-act=drop]')
    t.wait_for_function('game.stars===3')
    t.reload()
    assert t.inner_text('#homeStars')=='3/90'
    t.tap('#workshop')
    studio=t.locator('#atelierHost')
    assert studio.locator('button[data-room]').count()==2
    def tap(action):
        studio.locator('button[data-do="'+action+'"]:visible').first.tap()
    tap('test')
    for _ in range(2):tap('left')
    tap('drop')
    studio.locator('button[data-do=undo]:enabled').wait_for(timeout=5500)
    for _ in range(3):tap('right')
    tap('drop');tap('saveAfter')
    studio.locator('#workName').fill('离线草稿')
    tap('commitName')
    t.reload()
    assert t.evaluate("readObject('workshop').works[0].name")=='离线草稿'
    t.tap('#workshop')
    studio.locator('button[data-room=shelf]').tap()
    assert '已验证' in studio.locator('.workDetail').inner_text()
    tap('home')
    assert t.inner_text('#homeStars')=='3/90'
    assert not errors,errors
    b.close()
    print('offline release, no extra requests, touch, three stars, workshop proof and reload OK')
