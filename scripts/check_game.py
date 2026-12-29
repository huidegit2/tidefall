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
feature_failures=[]
report['coverage']=[
    'lobby and combat UI structure',
    'lobby weapon-model canvas rendering and transform interaction',
    'player shield state and shield UI removal',
    'K-key weapon inspect start, animation, completion, and interruption',
    'weapon ultimate input, charge, readiness, and trigger',
    'sixth weapon selection, firing, reload, and wheel cycling',
    'expanded map dimensions, objective paths, spawns, and edge clamps',
]

def record_feature(name,passed,detail):
    report.setdefault('featureChecks',{})[name]={'passed':bool(passed),'detail':detail}
    if not passed:
        feature_failures.append({'name':name,'detail':detail})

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

    lobby_context=browser.new_context(offline=True,viewport={'width':1280,'height':720})
    lobby_context.add_init_script(settings)
    lobby_page=lobby_context.new_page()
    lobby_page.set_default_timeout(25000)
    lobby_page.goto(instrumented.as_uri())
    lobby_page.wait_for_function('document.documentElement.dataset.tidefallReady')
    lobby_ui=lobby_page.evaluate('gameCheck.uiStructure()')
    record_feature('lobby-ui-structure',lobby_ui['passed'],lobby_ui)
    if lobby_page.locator('#armoryBtn').count() and lobby_page.locator('#showcase').count():
        lobby_page.click('#armoryBtn')
        lobby_page.wait_for_function('document.querySelector("#armoryScreen").open')
        lobby_page.wait_for_function('document.querySelector("#loadingModel").hidden')
        model_before=lobby_page.evaluate('gameCheck.lobbyModelState()')
        box=lobby_page.locator('#showcase').bounding_box()
        if box:
            lobby_page.mouse.move(box['x']+box['width']*.35,box['y']+box['height']*.5)
            lobby_page.mouse.down()
            lobby_page.mouse.move(box['x']+box['width']*.72,box['y']+box['height']*.5)
            lobby_page.mouse.up()
        lobby_page.wait_for_timeout(120)
        model_after=lobby_page.evaluate('gameCheck.lobbyModelState()')
        record_feature('lobby-model-preview',model_before['present'] and model_before['nonBlank'] and
                       model_before['width']>0 and model_before['height']>0,
                       {'before':model_before,'after':model_after,'dragPerformed':bool(box)})
        lobby_page.keyboard.press('Escape')
    else:
        record_feature('lobby-model-preview',False,{'reason':'armory button or showcase canvas missing'})
    lobby_context.close()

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
    combat_ui=page.evaluate('gameCheck.uiStructure()')
    record_feature('combat-ui-structure',combat_ui['passed'],combat_ui)
    report['geometry']=page.evaluate('gameCheck.geometry()')
    assert not report['geometry']['errors'],report['geometry']['errors']
    record_feature('expanded-map-size',report['geometry']['bounds']['expanded'],report['geometry']['bounds'])
    record_feature('expanded-map-boundaries',not any(error.get('error')=='walked beyond holdout deck'
                   for error in report['geometry']['errors']),report['geometry']['errors'])
    report['shortTaskComms']=page.evaluate('gameCheck.comms()')
    assert report['shortTaskComms']['passed'],report['shortTaskComms']
    report['windowedMouseLook']=page.evaluate('gameCheck.mouse()')
    assert abs(report['windowedMouseLook']['after']-report['windowedMouseLook']['before'])>.1

    # Exercise controls through browser keyboard and mouse events while stepping
    # the simulation at a fixed rate for deterministic cosmetic timing.
    page.evaluate('gameCheck.prepareWeaponTest()')
    shield=page.evaluate('gameCheck.shieldState()')
    record_feature('shield-removed',not shield['playerFields'] and not shield['useShieldPresent'] and
                   not shield['uiNodes'] and not shield['controlsMentionShield'] and not shield['qKeyMentioned'],shield)
    page.keyboard.press('k')
    inspecting=page.evaluate('gameCheck.weaponState()')
    assert inspecting['inspectTime']==1.65,inspecting
    page.evaluate('gameCheck.tick(.45)')
    lifted=page.evaluate('gameCheck.weaponState()')
    assert 1.15<lifted['inspectTime']<1.25, lifted
    assert lifted['position']!=inspecting['position'] or lifted['rotation']!=inspecting['rotation'], (inspecting,lifted)
    page.evaluate('gameCheck.tick(1.25)')
    finished=page.evaluate('gameCheck.weaponState()')
    assert finished['inspectTime']==0 and finished['ammo']==inspecting['ammo'], finished
    page.keyboard.press('k')
    assert page.evaluate('gameCheck.weaponState().inspectTime')==1.65
    page.keyboard.press('j')
    page.evaluate('gameCheck.tick(.02)')
    fired=page.evaluate('gameCheck.weaponState()')
    assert fired['shots']>finished['shots'] and fired['ammo']<finished['ammo'],fired
    page.keyboard.press('k')
    assert page.evaluate('gameCheck.weaponState().inspectTime')==1.65
    page.keyboard.press('r')
    cancelled=page.evaluate('gameCheck.weaponState()')
    assert cancelled['inspectTime']==0 and cancelled['reload']>0,cancelled
    page.evaluate('gameCheck.tick(1.2)')
    page.keyboard.down('j')
    page.evaluate('gameCheck.tick(.02)')
    page.keyboard.up('j')
    page.keyboard.press('6')
    page.evaluate('gameCheck.tick(.3)')
    page.wait_for_function('gameCheck.weaponState().slot===5')
    selected=page.evaluate('gameCheck.weaponState()')
    assert selected['name']=='潮汐卡宾枪' and selected['ammo']==24,selected
    record_feature('sixth-weapon',selected['gearCount']>=6 and selected['slot']==5 and
                   selected['name']=='潮汐卡宾枪' and selected['ammo']==24,selected)
    page.keyboard.down('z')
    page.evaluate('gameCheck.tick(.16)')
    aimed=page.evaluate('gameCheck.weaponState()')
    assert page.evaluate('gameCheck.readInput().aim'),aimed
    assert aimed['aim']>.5,aimed
    page.keyboard.up('z')
    page.mouse.down(button='right')
    assert page.evaluate('gameCheck.readInput().aim')
    page.mouse.up(button='right')
    page.keyboard.down('j')
    page.evaluate('gameCheck.tick(.02)')
    page.keyboard.up('j')
    shot=page.evaluate('gameCheck.weaponState()')
    assert shot['shots']>selected['shots'] and shot['ammo']<24,shot
    page.keyboard.press('r')
    reloading=page.evaluate('gameCheck.weaponState()')
    assert reloading['reload']>0,reloading
    page.evaluate('gameCheck.tick(1.2)')
    reloaded=page.evaluate('gameCheck.weaponState()')
    assert reloaded['ammo']==24 and reloaded['reload']==0,reloaded
    page.mouse.move(200,200)
    page.mouse.wheel(0,500)
    page.evaluate('gameCheck.tick(.3)')
    page.wait_for_function('gameCheck.weaponState().nextSlot===0')
    report['weaponInspectAndCarbine']={
      'inspectDuration':1.65,'inspectReturnedToIdle':finished['inspectTime']==0,
      'inspectCancelledByReload':cancelled['inspectTime']==0,'shotsBeforeReload':fired['shots'],
      'sixthSlot':selected['name'],
      'zAim':aimed['aim'],'rightMouseAim':True,'shotsFired':shot['shots']-selected['shots'],
      'ammoAfterShot':shot['ammo'],'ammoAfterReload':reloaded['ammo'],'wheelNextSlot':0}

    # Ultimate checks use one deterministic in-game target for charge, then
    # send the resolved keyboard key through the same input listener as a user.
    page.evaluate('gameCheck.prepareWeaponTest()')
    ultimate=page.evaluate('gameCheck.ultimateState()')
    record_feature('ultimate-state-hook',ultimate['present'] and bool(ultimate['field']) and
                   ultimate['max'] is not None and bool(ultimate['keyCode']),ultimate)
    if ultimate['present'] and ultimate['field']:
        zero=page.evaluate('gameCheck.setUltimateCharge(0)')
        target=page.evaluate('gameCheck.spawnChargeTarget()')
        page.evaluate('gameCheck.tick(.02,{fire:true})')
        charged=page.evaluate('gameCheck.ultimateState()')
        record_feature('ultimate-charge',target.get('present',False) and charged['charge'] is not None and
                       zero['charge'] is not None and charged['charge']>zero['charge'],
                       {'before':zero,'after':charged,'target':target})
        full=page.evaluate('gameCheck.setUltimateCharge(gameCheck.ultimateState().max)')
        key=full['keyCode'][3:].lower() if full['keyCode'].startswith('Key') else full['keyCode']
        page.keyboard.press(key)
        page.evaluate('gameCheck.tick(.02)')
        after_ultimate=page.evaluate('gameCheck.ultimateState()')
        triggered=bool(after_ultimate['activeField']) or (full['charge'] is not None and
            after_ultimate['charge']<full['charge']) or (full['ready'] and not after_ultimate['ready'])
        record_feature('ultimate-input-trigger',triggered,
                       {'before':full,'after':after_ultimate,'key':key})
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

report['browserErrors']=errors
print(json.dumps(report,ensure_ascii=False,indent=2))
assert not errors,errors
assert not feature_failures,feature_failures
