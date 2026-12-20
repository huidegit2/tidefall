// Each pair of lines belongs to one playable objective. The checkpoint's
// zone and step also tell us which earlier exchanges the pilot has heard.
const chapters = [
  {
    title:'三短一长', image:'__STILL0__', location:'北太平洋 · 白礁七号平台',
    body:'风暴切断了平台的通讯。撤离名单上，弟弟诺亚的名字被划掉了。返航前，艾琳从耳机里听到一串敲击声。三短一长，是他们小时候敲门的暗号。',
    lines:[
      [['塔台','艾琳，平台报的是全员撤离。你确定要降落？'],['艾琳','他怕吵醒我妈，半夜回来总这么敲窗。我听得出来。']],
      [['塔台','甲板底下还有一条旧通讯线。给它通电试试。'],['艾琳','听到了。每隔十一秒，三短一长。']],
      [['艾琳','维修机的橙灯全亮了。它们在拦救援队！'],['塔台','深渊泰坦接管了机群。它把整座平台封了。']],
      [['塔台','值班表对上了。最后一班潜水钟，十二个人。'],['艾琳','把船靠进货运港。剩下的十一位，我们也接回家。']]
    ]
  },
  {
    title:'最后一船电', image:'__STILL1__', location:'白礁七号 · 西货运港',
    body:'救援船把最后一组电池送到了码头。海面下，十二名夜班工人挤在停摆的潜水钟里。把电池运到泵站，才能让舱里的空气重新流动。',
    lines:[
      [['塔台','电池上车了。跟紧它，穿过吊机下面的通道。'],['艾琳','车尾绑着一只红手套。诺亚总拿它当路标。']],
      [['塔台','西侧轨道被堵了，先把装卸区清出来。'],['艾琳','从这儿能看见下潜井。钢缆还绷着。']],
      [['艾琳','他们在拉缆绳？我听见井里有东西在响。'],['塔台','提升机已经停了。下面有什么东西在托着他们。']],
      [['塔台','备用电池还有余量，分到两座充电台。'],['艾琳','留一组给提升机。万一得靠我们自己往上拉呢。']],
      [['塔台','泵站门开了。把车送到黄色管道下面。'],['艾琳','诺亚，你听得到吗？灯马上就会亮。']]
    ]
  },
  {
    title:'海面以下', image:'__STILL2__', location:'白礁七号 · 冷却泵站',
    body:'深度二百四十米。潜水钟的观察窗里亮起一盏小灯。随着冷却水重新流动，耳机里终于传来一个沙哑的声音。',
    lines:[
      [['诺亚','……姐？先开进水阀。这里热得连玻璃都起雾了。'],['艾琳','你小子。等你上来，再跟你算这笔账。']],
      [['诺亚','钟里有十二个人。老周的手伤了，还能跟我拌嘴。'],['艾琳','告诉老周，欠他的那顿面，我记着呢。']],
      [['诺亚','东边的压力表还在抖。能再开一台泵吗？'],['艾琳','两台都给你开。现在呢？']],
      [['诺亚','凉快多了。姐，别急着关掉泰坦。'],['艾琳','它在甲板上追着我打。你最好有个好理由。']],
      [['诺亚','断电那会儿我们一直在往下掉。是它抓住了缆绳。'],['艾琳','所以它一直守在井口……塔台，调出那段记录。']]
    ]
  },
  {
    title:'第十三个信号', image:'__STILL3__', location:'白礁七号 · 北侧雷达阵列',
    body:'雷达上出现第十三个信号。它和潜水钟一起发出求救声。要找出泰坦封锁甲板的原因，艾琳得把三座天线接回同一条线路。',
    lines:[
      [['塔台','南侧天线收到两组回声。后一组慢了半拍。'],['艾琳','把它们分开。我要听后面那组。']],
      [['泰坦记录','应急托举启动。悬吊载荷，十二人。'],['艾琳','是救援日志。它把敲击声转发给了我们。']],
      [['塔台','北侧有半份撤离清单。签发人那栏空着。'],['诺亚','雷击那一下，我们头顶的读卡器全灭了。']],
      [['塔台','明白了。平台读不到工牌，就把夜班的人全划走了。'],['艾琳','它手上明明有十二个人，岸上却说一个都没有。']],
      [['泰坦记录','人数冲突。封锁升降井，等待人工交接。'],['艾琳','收到，大家伙。我去把绞盘接过来。']]
    ]
  },
  {
    title:'接住他们', image:'__STILL4__', location:'白礁七号 · 涡轮机库',
    body:'绞盘已经锈了三年。只有停下两侧涡轮，把整座机库的电送进提升机，艾琳才能接过泰坦手里那根绷紧的钢缆。',
    lines:[
      [['艾琳','看见提升机了。手轮上全是盐。'],['塔台','支援机跟着你，让它帮你盯住背后。']],
      [['塔台','左右两边都要停。等风叶静了，再接绞盘。'],['诺亚','刚才上面突然安静了。姐，你还在吧？']],
      [['艾琳','在。给你敲个门。'],['诺亚','三短一长。听见了，这次换我给你开门。']],
      [['塔台','最后一组电池送来了。沿轨道走到头。'],['艾琳','绞盘转了！我这里的缆绳开始吃力了。']],
      [['诺亚','钟在往上走。我们跟泰坦脱开了！'],['塔台','十二人已由绞盘接管。泰坦的核心温度还在升。']]
    ]
  },
  {
    title:'松手，泰坦', image:'__STILL5__', location:'白礁七号 · 主反应堆',
    body:'交接完成，过热的泰坦仍在执行封锁。它的核心和反应堆连在一起。趁潜水钟升出海面，艾琳必须让这台救过十二个人的机器停下来。',
    lines:[
      [['艾琳','深渊泰坦，救援队已经接手。你可以松手了。'],['泰坦记录','交接确认……指令无响应。请手动停机。']],
      [['塔台','外盾已解除。趁现在打开核心外壳。'],['艾琳','胸口的灯在闪。它还在重复那个信号。']],
      [['诺亚','我们到一百米了。井壁上全是它抓出来的印子。'],['塔台','接通两侧冷却阀，让外壳停止再生。']],
      [['塔台','反应堆转速开始下降，维持住。'],['诺亚','已经看得到海面上的光了。']],
      [['诺亚','舱门开了！老周先走，我最后一个出去。'],['塔台','三座雷达会把暴走的核心标出来。']],
      [['诺亚','十二个人都上船了。姐，轮到你了。'],['艾琳','收到。大家伙，辛苦了。']]
    ]
  }
];
const homeArt='__STILL6__';
const chapterCuts=['__CUT0__','__CUT1__','__CUT2__','__CUT3__','__CUT4__','__CUT5__'];
const voicePortraits={'艾琳':'pilot','诺亚':'engineer','塔台':'controller','泰坦记录':'titan'};
const voiceBank = __VOICE_BANK__;
const speech = new Audio();
let activeClip = '';
let chapterLength;
let sceneLeft = 0, lastLine = -1;
let commsQueue=[], commsCurrent=null, commsUntil=0, commsTask='', suspendedComms=null;

function queueTaskComms() {
  const key=zone+'-'+step;
  if (commsTask===key) return;
  commsTask=key;
  for (const [index,[speaker,line]] of chapters[zone].lines[step].entries()) {
    const clip=key+'-'+index;
    commsQueue.push({key,index,speaker,line,clip,skip:0,length:voiceBank[clip][0]});
  }
}

function syncSpeech() {
  const paused = status==='paused' || document.hidden;
  speech.muted = !preferences.sound || !preferences.dubbing;
  if (paused || !activeClip) speech.pause();
  else if (speech.paused) speech.play().catch(error=>{
    if (error.name!=='AbortError') stopSpeech();
  });
  sound.duck(!!activeClip && !paused && !speech.muted);
}

function stopSpeech() {
  activeClip = '';
  speech.pause();
  sound.duck(false);
}

function narrate(clip) {
  stopSpeech();
  if (!preferences.sound || !preferences.dubbing) return;
  activeClip = clip;
  speech.src = voiceBank[clip][1];
  speech.volume = .96;
  syncSpeech();
}
speech.onended = stopSpeech;
speech.onerror = stopSpeech;
document.addEventListener('visibilitychange',syncSpeech);

function resetStory(carry=false) {
  if (!carry) {
    stopSpeech();
    commsQueue=[];
    commsCurrent=suspendedComms=null;
    commsUntil=0;
    commsTask='';
    $('radio').hidden=true;
  }
  $('chapter').hidden = true;
  $('chapter').classList.remove('suspended');
  sceneLeft = 0;
  lastLine = -1;
}

function startChapter() {
  if (!preferences.cinema) return;
  if (commsCurrent && commsUntil>player.elapsed) {
    const remaining=Math.max(0,commsUntil-player.elapsed-.5);
    suspendedComms={...commsCurrent,skip:commsCurrent.skip+commsCurrent.length-remaining,length:remaining};
    commsCurrent=null;
  }
  $('radio').hidden=true;
  const chapter = chapters[zone];
  const shotA = zone===0 ? chapterCuts[zone] : chapter.image;
  const shotB = zone===0 ? chapter.image : chapterCuts[zone];
  $('sceneArt').src = shotA;
  $('sceneCut').src = shotB;
  $('chapter').dataset.area=zone;
  $('sceneArea').textContent = `${fmt(zone + 1)}  /  06　　${chapter.location}`;
  $('sceneTitle').textContent = chapter.title;
  $('sceneBody').textContent = chapter.body;
  const clip = `intro-${zone}`;
  chapterLength = preferences.sound && preferences.dubbing ? voiceBank[clip][0] + 1.1 : 10.5;
  sceneLeft = chapterLength;
  paintChapter(0);
  $('chapter').hidden = false;
  narrate(clip);
  sound.effect(zone === 0 ? 'knock' : 'comms');
}

function paintChapter(progress) {
  const still=reducedMotion.matches;
  const pivot=[.38,.49,.44,.42,.55,.53][zone];
  const blend = still ? Number(progress>=pivot) : THREE.MathUtils.smoothstep(progress,pivot-.052,pivot+.052);
  $('sceneTimer').style.transform = `scaleX(${progress})`;
  $('sceneCut').style.opacity = blend;
  $('sceneArt').style.transform = still ? '' : `scale(${1.01+progress*.17})`;
  $('sceneCut').style.transform = still ? '' : `scale(${1.15-progress*.135})`;
}

function endChapter() {
  if (!sceneLeft) return;
  stopSpeech();
  $('chapter').hidden = true;
  sceneLeft = 0;
  if (suspendedComms) {
    commsQueue.unshift(suspendedComms);
    suspendedComms=null;
    commsUntil=0;
  }
  controls.reset();
  sound.effect('ready');
}

function tickChapter(dt) {
  if (sceneLeft <= dt) return endChapter();
  sceneLeft -= dt;
  paintChapter(1-sceneLeft/chapterLength);
}

function updateComms() {
  const first=zone===0 && step===0 ? 15 : 4.5;
  if(encounter.time>=first) queueTaskComms();
  if(commsCurrent && player.elapsed>=commsUntil) commsCurrent=null;
  if(!commsCurrent && commsQueue.length && player.elapsed>=commsUntil) {
    commsCurrent=commsQueue.shift();
    const {key,index,speaker,line,clip,skip,length}=commsCurrent;
    commsUntil=player.elapsed+length+.5;
    if(key===zone+'-'+step) lastLine=index;
    $('voicePortrait').className=voicePortraits[speaker];
    $('speaker').textContent=speaker;
    $('transmission').textContent=line;
    narrate(clip);
    if(skip && activeClip) speech.currentTime=skip;
    const knock=(key==='4-2' && index===0) || (key==='5-1' && index===1);
    if(preferences.radio || preferences.dubbing) sound.effect(knock ? 'knock' : 'comms');
  }
  $('radio').hidden=!(preferences.radio && commsCurrent);
}

function openLog() {
  const chapter = chapters[zone];
  $('logArea').textContent = `${campaign[zone].name}　/　通讯记录`;
  $('logTitle').textContent = chapter.title;
  $('logSummary').textContent = chapter.body;
  const list = $('logList');
  list.replaceChildren();
  for (let i=0; i<=step; i++) {
    const lines = chapter.lines[i];
    const count = i === step ? lastLine+1 : lines.length;
    for (const [speaker, line] of lines.slice(0,count)) {
      const row = document.createElement('p');
      const name = document.createElement('b');
      const portrait = document.createElement('i');
      portrait.className = voicePortraits[speaker];
      name.textContent = speaker;
      row.append(portrait,name,line);
      list.append(row);
    }
  }
  show('radioScreen');
  list.scrollTop=list.scrollHeight;
}
