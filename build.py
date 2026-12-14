"""Build a self-contained game and an isolated, optional design playground."""
import argparse
import base64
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

def assemble(out,html,styles,js):
    html=html.replace('{{version}}',read('VERSION').strip()).replace('{{rule}}','湖畔工坊')
    html=html.replace('/*styles*/','\n'.join(read(f+'.css') for f in ['src/common',*styles]))
    html=html.replace('/*scripts*/',js)
    if 'LAKE_DATA' in html:
        html=html.replace('LAKE_DATA',data('assets/lake.png'))
    html=html.replace('FONT_DATA',data('assets/pixel.woff2'))
    html=html.replace('FONT_LICENSE',read('assets/OFL.txt'))
    out.mkdir(parents=True,exist_ok=True)
    (out/'index.html').write_text(html,encoding='utf-8')

def build(out):
    # The workshop's shadow tree inherits the embedded font. Keep its selectors local.
    css=read('src/common.css').split('\n',1)[1]+read('workshop/desk.css')
    css=css.replace(':root',':host').replace('body','#bench')+read('workshop/official.css')
    kit=read('workshop/official.html').replace('/*deskStyles*/',css)
    html=read('src/index.html').replace('<!-- studio -->',kit)
    modules=scripts(*desk,'workshop/library',*editor,'workshop/official',*controls,'workshop/start')
    js=scripts(*core,'src/levels','src/quest-ui','src/forge','src/app').replace('/*studioModules*/',modules)
    assemble(out,html,['src/style','src/quest','src/forge'],js)

def build_design(out):
    prototype=scripts(*core,*desk,'design/almanac','design/studio',*editor,'workshop/share',*controls,'design/start')
    assemble(out/'design',read('design/index.html'),['workshop/desk'],prototype)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preview',action='store_true',help='Write the test build to dist/preview')
    parser.add_argument('--with-design',action='store_true',help='Also build the separate archived prototype')
    args=parser.parse_args()
    out=root/'dist'/('preview' if args.preview else '')
    build(out)
    if args.with_design:
        build_design(out)
