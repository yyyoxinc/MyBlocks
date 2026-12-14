"""Bundle all local assets as a single, offline-ready HTML file with no network calls."""
import base64
from pathlib import Path
root=Path(__file__).resolve().parent
def read(name):return (root/name).read_text(encoding="utf-8")
def data(name):
    return base64.b64encode((root/name).read_bytes()).decode('ascii')
html=read('src/index.html').replace('/*styles*/',read('src/style.css'))
html=html.replace('/*scripts*/','\n'.join(read('src/'+f+'.js') for f in ['engine','fun','gesture','art','effects','music','app']))
html=html.replace('LAKE_DATA',data('assets/lake.png')).replace('FONT_DATA',data('assets/pixel.woff2'))
html=html.replace('FONT_LICENSE',read('assets/OFL.txt'))
(root/'dist').mkdir(exist_ok=True)
(root/'dist/index.html').write_text(html,encoding='utf-8')
