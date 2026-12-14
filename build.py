"""Bundle all local assets as a single, offline-ready HTML file with no network calls."""
import argparse, base64
from pathlib import Path
root=Path(__file__).resolve().parent
def read(name):return (root/name).read_text(encoding="utf-8")
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('version',nargs='?',choices=['1.81','1.82'],default=read('VERSION').strip())
version=parser.parse_args().version
def data(name):
    return base64.b64encode((root/name).read_bytes()).decode('ascii')
html=read('src/index.html').replace('{{version}}',version)
html=html.replace('{{rule}}','相邻坍塌' if version=='1.81' else '连带坍塌')
html=html.replace('/*styles*/',read('src/style.css'))
html=html.replace('/*scripts*/','\n'.join(read('src/'+f+'.js') for f in ['engine','fun','gesture','art','effects','music','app']))
html=html.replace('LAKE_DATA',data('assets/lake.png')).replace('FONT_DATA',data('assets/pixel.woff2'))
html=html.replace('FONT_LICENSE',read('assets/OFL.txt'))
out=root/'dist'/('v'+version)
out.mkdir(parents=True,exist_ok=True)
(out/'index.html').write_text(html,encoding='utf-8')
