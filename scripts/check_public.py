from pathlib import Path
from html.parser import HTMLParser
import re,hashlib
root=Path(__file__).resolve().parent.parent
html=(root/'tidefall.html').read_text(encoding='utf-8')
clips=len(re.findall(r'data:audio/mpeg;base64,',html));assert clips==67,clips
for pattern in (r'api[.]fish[.]audio',r'FISH_AUDIO_API_KEY',r'OPENAI_API_KEY',r'Authorization: Bearer',r'gitee[.]15',r'0d04086e61104e46a6305d15ac32715a',r'sk-[A-Za-z0-9]{24,}'):
 assert not re.search(pattern,html,re.I),pattern
assert not re.search(r'__(?:STYLE|VENDOR|GAME|VOICE_BANK|CUT[0-9]|STILL[0-9]|SECTOR[0-9])__',html)
class LocalRefs(HTMLParser):
 def handle_starttag(self,tag,attrs):
  for k,v in attrs:
   if k in ('src','href') and v and not v.startswith(('#','https:','http:','mailto:','data:')):
    target=(root/'site'/v).resolve()
    assert target.is_relative_to((root/'site').resolve()) and target.is_file(),(tag,k,v)
LocalRefs().feed((root/'site/index.html').read_text(encoding='utf-8'))
assert len(list((root/'src/dub-fish').glob('*.mp3')))==67
assert (root/'src/dub-fish/duration.json').is_file()
assert (root/'src/node_modules/three/LICENSE').is_file()
assert (root/'src/node_modules/@fontsource/archivo-black/LICENSE').is_file()
assert (root/'src/node_modules/@fontsource/barlow-condensed/LICENSE').is_file()
assert (root/'src/Noto-OFL.txt').is_file()
assert (root/'LICENSE-FONTS.txt').is_file()
p=root/'tidefall.html';print({'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'bytes':p.stat().st_size,'clips':clips})
print('Pages links, assets, licenses and credential scans OK')