"""Build a self-contained game and an isolated, optional design playground."""
import argparse
import base64
from pathlib import Path

root=Path(__file__).resolve().parent
def read(name):
    return (root/name).read_text(encoding="utf-8")
def data(name):
    return base64.b64encode((root/name).read_bytes()).decode('ascii')

core=['engine','fun','challenge','gesture','art','effects','quest-art','music']

def assemble(out,template,styles,scripts):
    html=read(template).replace('{{version}}',read('VERSION').strip())
    html=html.replace('{{rule}}','湖畔试炼')
    html=html.replace('/*styles*/','\n'.join(read(f+'.css') for f in ['src/common',*styles]))
    html=html.replace('/*scripts*/','\n'.join(read(f+'.js') for f in scripts))
    if 'LAKE_DATA' in html:
        html=html.replace('LAKE_DATA',data('assets/lake.png'))
    html=html.replace('FONT_DATA',data('assets/pixel.woff2'))
    html=html.replace('FONT_LICENSE',read('assets/OFL.txt'))
    out.mkdir(parents=True,exist_ok=True)
    (out/'index.html').write_text(html,encoding='utf-8')

def build(out):
    assemble(out,'src/index.html',['src/style','src/quest'],
             ['src/'+f for f in core+['levels','quest-ui','app']])
    assemble(out/'design','design/index.html',['workshop/desk'],
             ['src/'+f for f in core]+['workshop/rules','workshop/templates','design/almanac',
              'design/studio','workshop/common','workshop/editor','workshop/share','workshop/input',
              'workshop/play','design/start'])

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preview',action='store_true',help='Write the test build to dist/preview')
    args=parser.parse_args()
    build(root/'dist'/('preview' if args.preview else ''))
