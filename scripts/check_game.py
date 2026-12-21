"""Run offline Playwright checks against the delivered one-file game."""
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse
import json

from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--source',type=Path,default=ROOT/'tidefall.html')
parser.add_argument('--seeds',type=int,default=2)
args=parser.parse_args()
html=args.source.resolve().read_text(encoding='utf-8')
assert html.count('data:audio/mpeg;base64,')==67
assert 'window.gameCheck' not in html
entry='boot().catch(reportError);'
assert html.count(entry)==1
hooks=(ROOT/'scripts/game_test_hooks.js').read_text(encoding='utf-8')
errors=[]
report={}

def open_game(context,path):
    page=context.new_page()
    page.set_default_timeout(25000)
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.on('console',lambda msg:errors.append(msg.text[:600]) if msg.type=='error' or 'GL_INVALID' in msg.text else None)
    page.on('request',lambda request:errors.append('External request '+request.url[:120])
            if not request.url.startswith(('data:','blob:',path.as_uri())) else None)
    page.goto(path.as_uri())
    page.wait_for_function('document.documentElement.dataset.tidefallReady')
    page.click('#startBtn')
    page.wait_for_function('!document.querySelector("#combatUI").hidden && document.querySelector("#curtain").hidden')
    assert page.locator('#touchUI').is_hidden()
    if 'NotAllowedError' in page.evaluate('String(HTMLCanvasElement.prototype.requestPointerLock)'):
        page.wait_for_function('!document.querySelector("#mouseHelp").hidden')
        assert '可在窗口内移动鼠标' in page.locator('#mouseHelp').inner_text()
    return page

with TemporaryDirectory(prefix='tidefall-offline-') as folder,sync_playwright() as playwright:
    folder=Path(folder)
    standalone=folder/'tidefall.html'
    standalone.write_text(html,encoding='utf-8')
    instrumented=folder/'instrumented.html'
    instrumented.write_text(html.replace(entry,hooks+'\n'+entry),encoding='utf-8')
    installs=sorted((Path.home()/'AppData/Local/ms-playwright').glob('chromium-*/chrome-win64/chrome.exe'))
    launch={'executable_path':str(installs[-1])} if installs else {}
    browser=playwright.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader'],**launch)
    settings="localStorage.setItem('tidefall.settings.2',JSON.stringify({sound:false,cinema:false,quality:'low'}));"
    context=browser.new_context(offline=True,has_touch=True,viewport={'width':1280,'height':720})
    context.add_init_script(settings)
    context.add_init_script("HTMLCanvasElement.prototype.requestPointerLock=()=>Promise.reject(new DOMException('Test denial','NotAllowedError'));")
    page=open_game(context,standalone)
    for slot,name in [(2,'熔星重炮'),(3,'极光光束'),(4,'弧光短铳'),(5,'裂潮光刃'),(1,'潮汐脉冲')]:
        page.keyboard.press(str(slot))
        page.wait_for_function('name=>document.querySelector("#itemName").textContent===name',arg=name)
        page.wait_for_timeout(300)
    for width,height in [(1440,810),(840,472),(568,320),(390,844),(320,568)]:
        page.set_viewport_size({'width':width,'height':height})
        assert page.locator('#touchUI').is_hidden()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.keyboard.press('p')
    page.wait_for_function('document.querySelector("#pauseScreen").open')
    page.click('#pauseHelp')
    page.wait_for_function('document.querySelector("#controls").open')
    assert page.locator('#mouseHelp').is_visible()
    assert '在窗口内移动鼠标' in page.locator('#mouseHelp').inner_text()
    page.locator('#controls [data-close]').click()
    page.click('#quitBtn')
    page.reload()
    page.wait_for_function('document.documentElement.dataset.tidefallReady')
    assert page.locator('#saved').is_visible()
    context.close()
    report['offlineTouchCapableDesktop']=True

    context=browser.new_context(offline=True,viewport={'width':1280,'height':720})
    context.add_init_script(settings)
    context.add_init_script("HTMLCanvasElement.prototype.requestPointerLock=()=>Promise.reject(new DOMException('Test denial','NotAllowedError'));")
    page=open_game(context,instrumented)
    report['geometry']=page.evaluate('gameCheck.geometry()')
    assert not report['geometry']['errors'],report['geometry']['errors']
    report['shortTaskComms']=page.evaluate('gameCheck.comms()')
    assert report['shortTaskComms']['passed'],report['shortTaskComms']
    report['windowedMouseLook']=page.evaluate('gameCheck.mouse()')
    assert abs(report['windowedMouseLook']['after']-report['windowedMouseLook']['before'])>.1
    context.close()

    report['campaigns']=[]
    for seed in range(args.seeds):
        context=browser.new_context(offline=True,viewport={'width':840,'height':472})
        context.add_init_script(settings)
        page=open_game(context,instrumented)
        page.evaluate('seed=>gameCheck.seed(seed)',seed+56869)
        result=page.evaluate('gameCheck.campaign(2400)')
        assert result['won'] and not result['saved'] and len(result['tasks'])==30,result
        played={clip for clip in result['clips'] if len(clip.split('-'))==3}
        assert len(played)==60,{'missing':60-len(played),'played':sorted(played)}
        report.setdefault('commsCoverage',[]).append({'clips':len(played),'missing':60-len(played)})
        report['campaigns'].append({key:result[key] for key in ('won','elapsed','kills')})
        context.close()
    context=browser.new_context(offline=True,viewport={'width':840,'height':472})
    context.add_init_script("localStorage.setItem('tidefall.settings.2',JSON.stringify({sound:false,cinema:true,quality:'low'}));")
    page=open_game(context,instrumented)
    result=page.evaluate('gameCheck.campaign(2400)')
    assert result['won'] and len(result['tasks'])==30,result
    task_clips={clip for clip in result['clips'] if len(clip.split('-'))==3}
    intros={clip for clip in result['clips'] if clip.startswith('intro-')}
    assert len(task_clips)==60 and len(intros)==6,{'taskClips':len(task_clips),'intros':sorted(intros)}
    report['cinematicCampaignComms']={'won':True,'taskClips':len(task_clips),'chapterIntros':len(intros)}
    context.close()
    browser.close()

assert not errors,errors
report['browserErrors']=errors
print(json.dumps(report,ensure_ascii=False,indent=2))
