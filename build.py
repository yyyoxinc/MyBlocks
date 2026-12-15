"""Build the offline game, optional web edition and archived playground."""
import argparse
import base64
import hashlib
from pathlib import Path

root=Path(__file__).resolve().parent
def read(name):
    return (root/name).read_text(encoding="utf-8")
def data(name):
    return base64.b64encode((root/name).read_bytes()).decode('ascii')
def scripts(*names):
    return '\n'.join(read(f+'.js') for f in names)

core=['src/'+name for name in ['engine','fun','challenge','gesture','art','effects','quest-art','music']]
desk=['workshop/rules','workshop/templates']
editor=['workshop/common','workshop/editor']
controls=['workshop/input','workshop/play']

def online(out,html):
    # Inline everything required for play. Only decorative scenery is asynchronous.
    lake=(root/'web/lake.webp').read_bytes()
    name='lake-'+hashlib.sha256(lake).hexdigest()[:12]+'.webp'
    (out/name).write_bytes(lake)
    (out/'.nojekyll').touch()
    original=hashlib.sha256((out.parent/'index.html').read_bytes()).hexdigest()
    html=html.replace('<html lang="zh-CN">','<html lang="zh-CN" data-loading>')
    html=html.replace('<link rel="icon" href="data:,">',
        '<meta name="myblocks-offline-sha256" content="'+original+'">\n'
        '<meta name="description" content="我的方块 · 湖畔工坊。用键盘或触屏挑战 30 关，在工坊设计自己的关卡。">\n'
        '<link rel="icon" href="data:,">')
    styles,html=html.split('</style>\n</head>\n<body>',1)
    head,styles=styles.split('<style>',1)
    html=head+'</head>\n<body>\n'+read('web/boot.html')+'<style>'+styles+read('web/online.css')+'</style>\n'+html
    html=html.replace('url(data:image/png;base64,LAKE_DATA)','none')
    html=html.replace('FONT_DATA',data('web/ui.woff2'))
    html=html.replace('<main id="home">','<main id="home">\n'
        '  <button id="routeMenu" aria-label="线路与存档" aria-haspopup="dialog">'
        '<i aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M1 10h3v4H1zM6 6h3v8H6zM11 2h3v12h-3z"/></svg></i>'
        '<span>线路与存档</span></button>')
    html=html.replace("<script>\n'use strict';",read('web/panel.html')+
        "<script>window.gameLoad(2)</script>\n<script>\n'use strict';")
    version=read('VERSION').strip()
    mirror='https://myblocks-lake.jauntycoil32.chatgpt.site/'
    # A frozen V2.0 archive with the same offline HTML, independent of Releases redirects.
    backup=('https://codeload.github.com/yyyoxinc/MyBlocks/zip/9f652d4612ec5565b7cc628a6808bc6155bbe780'
            if version=='2.0' else mirror+'MyBlocks-v'+version+'.zip')
    page=(html.replace('{{lake}}',name).replace('{{backup}}',backup).replace('{{primary}}','https://yyyoxinc.github.io/MyBlocks/')
        .replace('{{mirror}}',mirror).replace('{{zip}}',mirror+'MyBlocks-v'+version+'.zip')
        .replace('{{html}}','https://github.com/yyyoxinc/MyBlocks/releases/download/v'+version+'/MyBlocks.html'))

    # A changed shell, including the hashed background path, updates the browser cache.
    revision=hashlib.sha256(page.encode()).hexdigest()[:16]
    marker='<meta name="myblocks-web" content="'+revision+'">'
    worker=read('web/sw.js').replace('{{revision}}',revision).replace('{{lake}}',name).replace('{{buildMarker}}',marker)
    (out/'sw.js').write_text(worker,encoding='utf-8')
    return page.replace('</head>',marker+'\n</head>')

def assemble(out,html,styles,js,web=False):
    html=html.replace('{{version}}',read('VERSION').strip()).replace('{{rule}}','湖畔工坊')
    html=html.replace('/*styles*/','\n'.join(read(f+'.css') for f in ['src/common',*styles]))
    html=html.replace('/*scripts*/',js)
    out.mkdir(parents=True,exist_ok=True)
    if web:
        html=online(out,html)
    elif 'LAKE_DATA' in html:
        html=html.replace('LAKE_DATA',data('assets/lake.png'))
    if not web:html=html.replace('FONT_DATA',data('assets/pixel.woff2'))
    html=html.replace('FONT_LICENSE',read('assets/OFL.txt'))
    (out/'index.html').write_text(html,encoding='utf-8')

def build(out,web=False):
    # The workshop's shadow tree inherits the embedded font. Keep its selectors local.
    css=read('src/common.css').split('\n',1)[1]+read('workshop/desk.css')
    css=css.replace(':root',':host').replace('body','#bench')+read('workshop/official.css')
    kit=read('workshop/official.html').replace('/*deskStyles*/',css)
    html=read('src/index.html').replace('<!-- studio -->',kit)
    shared=[*desk,'workshop/library']
    # The online transfer dialog uses the same workshop validators as the editor.
    modules=scripts(*([] if web else shared),*editor,'workshop/official',*controls,'workshop/start')
    js=scripts(*core,'src/levels','src/quest-ui',*(shared if web else []),'src/forge','src/app').replace('/*studioModules*/',modules)
    if web:js+='\n'+scripts('web/profile','web/online')
    assemble(out,html,['src/style','src/quest','src/forge'],js,web)

def build_design(out):
    prototype=scripts(*core,*desk,'design/almanac','design/studio',*editor,'workshop/share',*controls,'design/start')
    assemble(out/'design',read('design/index.html'),['workshop/desk'],prototype)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--web',action='store_true',help='Also build the online game in dist/web')
    parser.add_argument('--preview',action='store_true',help='Write the test build to dist/preview')
    parser.add_argument('--with-design',action='store_true',help='Also build the separate archived prototype')
    args=parser.parse_args()
    out=root/'dist'/('preview' if args.preview else '')
    build(out)
    if args.web: build(out/'web',web=True)
    if args.with_design:
        build_design(out)
