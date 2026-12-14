"""Test only embedded resources, with network disabled. Use --file where file URLs are allowed."""
import pathlib,os,shutil,sys
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
out=root/'dist'/os.environ.get('GAME_BUILD','')
version=(root/'VERSION').read_text().strip()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=shutil.which('chromium'))
    context=b.new_context(offline=True,viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    t=context.new_page()
    errors=[]
    t.on('pageerror',lambda e:errors.append(str(e)))
    pages={name:(out/name).as_uri() if '--file' in sys.argv else 'http://127.0.0.1/'+name
           for name in ['index.html','design/index.html']}
    if '--file' not in sys.argv:
        for name,url in pages.items():
            t.route(url,lambda r,req,f=out/name:r.fulfill(path=f,content_type='text/html; charset=utf-8'))
    t.on('request',lambda r:errors.append(r.url) if r.url.startswith(('http:','https:')) and r.url not in pages.values() else None)
    t.goto(pages['index.html'])
    assert 'V'+version in t.title()
    t.tap('#challenges');t.tap('[data-stage="1"]');t.tap('[data-do=launchQuest]')
    t.tap('[data-act=right]');t.tap('[data-act=right]');t.tap('[data-act=drop]')
    t.wait_for_function('game.stars===3')
    t.reload()
    assert t.inner_text('#homeStars')=='3/90'
    t.tap('#workshop')
    studio=t.locator('#atelierHost')
    studio.locator('button[data-do=save]').tap()
    studio.locator('#workName').fill('离线草稿')
    studio.locator('button[data-do=commitName]').tap()
    t.reload()
    assert t.evaluate("readObject('workshop').works[0].name")=='离线草稿'
    t.goto(pages['design/index.html'])
    t.tap('button[data-room=share]');t.tap('[data-do=receive]');t.tap('[data-do=sampleCode]')
    t.tap('[data-do=guest]');t.tap('[data-do=drop]')
    t.wait_for_function('progress.guest')
    t.reload()
    assert t.evaluate('progress.guest')
    assert not errors,errors
    b.close()
    print('offline game and standalone prototype, touch, proof, and reload OK')
