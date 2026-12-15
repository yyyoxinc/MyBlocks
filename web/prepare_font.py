"""Refresh the small web-only font after changing visible game text."""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parents[1]
source = [f for directory in ('src', 'workshop', 'web')
          for f in (root/directory).iterdir() if f.suffix in ('.js','.html','.css')]
text = ''.join(f.read_text(encoding='utf-8') for f in source)
font = TTFont(root/'assets/pixel.woff2', recalcTimestamp=False)
options = subset.Options()
options.name_IDs = ['*']
options.name_languages = ['*']
chosen = subset.Subsetter(options)
chosen.populate(unicodes=set(map(ord, text)) | set(range(32,127)))
chosen.subset(font)
# The OFL reserves the original family name. Keep attribution and license records.
names = {1:'MyBlocks UI', 2:'Regular', 3:'MyBlocks UI Regular', 4:'MyBlocks UI Regular',
         6:'MyBlocksUI-Regular', 16:'MyBlocks UI', 17:'Regular'}
for record in font['name'].names:
    if record.nameID in names:
        record.string = names[record.nameID].encode(record.getEncoding())
font.save(root/'web/ui.woff2')
print('Included glyphs:', len(font.getBestCmap()))
