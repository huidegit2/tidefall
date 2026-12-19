from pathlib import Path
from base64 import b64encode
import subprocess, sys, re, json
D=Path(__file__).resolve().parent
root=D.parent
def read(path): return (D/path).read_text(encoding='utf-8-sig')
def uri(mime,file): return 'data:'+mime+';base64,'+b64encode(file.read_bytes()).decode('ascii')
html=read('shell.html')
audio=D/'dub-fish'
durations=json.loads((audio/'duration.json').read_text(encoding='utf-8-sig'))
assert len(durations)==67
clips={Path(name).stem:[round(duration,3),uri('audio/mpeg',audio/name)] for name,duration in durations.items()}
fonts=D/'node_modules/@fontsource'
assets={
 'TITLE':uri('font/woff2',D/'headings.woff2'),
 'CONDENSED':uri('font/woff2',fonts/'barlow-condensed/files/barlow-condensed-latin-600-normal.woff2'),
 'ARCHIVO':uri('font/woff2',fonts/'archivo-black/files/archivo-black-latin-400-normal.woff2'),
 'COVER':uri('image/webp',D/'generated/v4-title.webp'),
 'SKY':uri('image/webp',D/'generated/storm.webp'),
 'PILOT':uri('image/webp',root/'assets/tidefall/cg/lan.webp'),
 'ENGINEER':uri('image/webp',root/'assets/tidefall/cg/chuan.webp'),
 'OPERATOR':uri('image/webp',root/'assets/tidefall/cg/control.webp'),
 'AUTOMATON':uri('image/webp',root/'assets/tidefall/cg/titan.webp'),
 'HERO_ART':uri('image/webp',root/'assets/tidefall/cg/lan-deck.webp'),
 'VOICE_BANK':json.dumps(clips,separators=(',',':')),
 **{f'STILL{i}':uri('image/webp',root/f'assets/tidefall/{name}.webp') for i,name in enumerate(('cg/approach','cargo','bell','signal','winch','titan','cg/reunion'))},
 **{f'CUT{i}':uri('image/webp',root/f'assets/tidefall/cg/{name}.webp') for i,name in enumerate(('carrier','power','engineer','radio','cable','hull'))},
 **{f'SECTOR{i}':uri('image/webp',D/f'generated/sector-{i}.webp') for i in range(6)},
}
modules=''
for name in ('storm','sound','platform','sectors','robots','gauntlet','atmosphere','lighting','effects','objectives','navigation','threats'):
    if not (D/(name+'.js')).exists() and 'menu' in sys.argv: continue
    module=read(name+'.js')
    exports=re.findall('^export (?:function|const) (\\w+)',module,re.M)
    assert exports,name
    modules += '\n// '+name+'\nconst {'+', '.join(exports)+'} = (() => {\n'+module.replace('export ','')+'\nreturn {'+', '.join(exports)+'};\n})();\n'
script=modules+'\n'+read('menu.js')+'\n'
for name in ('raid','story','loadout','engine','battle','hud','input'):
    if (D/(name+'.js')).exists():script+=read(name+'.js')+'\n'
script += '\nboot().catch(reportError);\n'
(D/'check.mjs').write_text(script,encoding='utf-8')
subprocess.run(['node','--check',str(D/'check.mjs')],check=True)
licenses='\n'.join(read(f) for f in ('node_modules/three/LICENSE','Noto-OFL.txt','node_modules/@fontsource/archivo-black/LICENSE','node_modules/@fontsource/barlow-condensed/LICENSE'))
style=read('operations.css')+'\n'+read('telemetry.css')
html=html.replace('__STYLE__',style).replace('__VENDOR__',read('vendor-bundle.js')).replace('__GAME__',script).replace('__LICENSES__',licenses.replace('--','=='))
for name,data in assets.items():
    key='__'+name+'__'
    assert html.count(key)==1,key
    html=html.replace(key,data)
assert not re.search(r'sk-[a-zA-Z0-9]{24,}|Authorization: Bearer|OPENAI_API_KEY|gitee[.]15|api[.]fish[.]audio|FISH_AUDIO_API_KEY',html)
assert html.count('</script>')==3
out=D/'local.html' if 'test' in sys.argv or 'menu' in sys.argv else root/'tidefall.html'
if 'instrument' in sys.argv:
    out=D/'sim.html'
    html=html.replace('boot().catch(reportError);',read('instrument.js')+'\nboot().catch(reportError);')
tmp=out.with_suffix('.new')
tmp.write_text(html,encoding='utf-8')
tmp.replace(out)
print(out.name,out.stat().st_size)
