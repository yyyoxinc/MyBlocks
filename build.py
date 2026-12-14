"""Build a self-contained game. A named subdirectory keeps test builds separate."""
import argparse
import base64
from pathlib import Path

root=Path(__file__).resolve().parent
def read(name):
    return (root/name).read_text(encoding="utf-8")
def data(name):
    return base64.b64encode((root/name).read_bytes()).decode('ascii')

def build(out):
    version=read('VERSION').strip()
    html=read('src/index.html').replace('{{version}}',version)
    html=html.replace('{{rule}}','湖畔试炼')
    html=html.replace('/*styles*/',read('src/style.css')+'\n'+read('src/quest.css'))
    scripts=['engine','fun','levels','challenge','gesture','art','effects','quest-art','music','quest-ui','app']
    html=html.replace('/*scripts*/','\n'.join(read('src/'+f+'.js') for f in scripts))
    html=html.replace('LAKE_DATA',data('assets/lake.png')).replace('FONT_DATA',data('assets/pixel.woff2'))
    html=html.replace('FONT_LICENSE',read('assets/OFL.txt'))
    out.mkdir(parents=True,exist_ok=True)
    (out/'index.html').write_text(html,encoding='utf-8')

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preview',action='store_true',help='Write the test build to dist/preview')
    args=parser.parse_args()
    build(root/'dist'/('preview' if args.preview else ''))
