// Chapter map, independent records and the in-game challenge rail.
const book={};
let chapter=0,stageId=1,mapOrigin='',restartOrigin='',unlocked=false;
const inQuest=()=>game instanceof ChallengeGame;
const chapterOf=id=>Math.floor((id-1)/10);
const totalStars=()=>[0,1,2].reduce((n,i)=>n+chapterStars(book,i),0);
const levelTitle=s=>padNumber(s.id)+' · '+s.name;
const ico=name=>'<i>'+svg(name)+'</i>';
const starIcon=()=>ico('star');
const pieceNames=['折角','长条','短条','十字','凹形','单格','折角'];
const pieceName=p=>isPower(p)?powerNames[p]:pieceNames[p];
function timeLabel(ms){
  const seconds=Math.floor(ms/1000);
  return padNumber(Math.floor(seconds/60))+':'+padNumber(seconds%60);
}
function resultTime(ms){
  return timeLabel(ms)+'.'+Math.floor(ms%1000/100);
}
function starGroup(n){
  return '<span class="starRow" aria-label="'+n+' 星">'+[1,2,3].map(i=>
    '<i class="'+(i<=n?'lit':'')+'">'+svg('star')+'</i>').join('')+'</span>';
}
function readStage(stage){
  const {best,save}=readObject('quest.'+stage.id);
  const validBest=[1,2,3].includes(best?.stars)&&Number.isInteger(best.steps)&&best.steps>0&&best.steps<=stage.queue.length&&
    Number.isSafeInteger(best.ms)&&best.ms>=0;
  return {best:validBest?best:null,save:typeof save==='string'?save:null};
}
function readBook(){
  for(const stage of stages)book[stage.id]=readStage(stage);
  if(Number.isInteger(settings.quest)&&stages[settings.quest-1]&&openChapter(book,chapterOf(settings.quest)))
    stageId=settings.quest;
  chapter=chapterOf(stageId);
}
function storeStage(id){
  // A paused attempt in another tab must never lower a completed record.
  const {best}=readStage(stages[id-1]);
  if(best&&isBetter(best,book[id].best))book[id].best=best;
  write('quest.'+id,JSON.stringify(book[id]));
}
function rememberQuest(){
  book[game.stage.id].save=game.snapshot();
  storeStage(game.stage.id);
}
function readAttempt(stage){
  const slot=book[stage.id];
  if(slot.save){
    try{return new ChallengeGame(stage,event,slot.save)}
    catch{slot.save=null;storeStage(stage.id);toast('这关的进度无法读取，已保留最佳纪录')}
  }
  return new ChallengeGame(stage,event);
}
function finishQuest(){
  const s=game.stage,record=book[s.id],next=chapterOf(s.id)+1;
  unlocked=false;
  record.save=null;
  if(game.outcome==='won'){
    const before=openChapter(book,next);
    if(isBetter(game.result,record.best))record.best=game.result;
    unlocked=!before&&openChapter(book,next);
    sound('victory',game.stars);vibrate([25,45,35,45,45]);
  }else{
    sound('miss');vibrate(42);
  }
  storeStage(s.id);
  cancelInputs();dirty=true;
  sheet('verdict');
}
function questMap(origin=''){
  if(inQuest())home();
  mapOrigin=origin;
  chapter=chapterOf(stageId);
  sheet('chapters');
}
function selectStage(id){
  if(!stages[id-1]||!openChapter(book,chapterOf(id)))return;
  if(inQuest())home();
  stageId=id;chapter=chapterOf(id);sheet('brief');
}
function beginQuest(fresh){
  const s=stages[stageId-1];
  if(!s||!openChapter(book,chapterOf(stageId)))return;
  if(modal.open)closeSheet();
  settings.quest=stageId;saveSettings();
  game=fresh?new ChallengeGame(s,event):readAttempt(s);
  mountGame();
}
function changeChapter(delta){
  chapter=(chapter+delta+3)%3;
  sheet('chapters');
}
function mapHTML(){
  const open=openChapter(book,chapter),earned=chapterStars(book,chapter),up=chapter+1;
  const need=chapterCosts[chapter]-chapterStars(book,chapter-1);
  const progress=earned===30?'本章已集齐 30 颗星':up<3&&!openChapter(book,up)?
    '本章再得 '+(chapterCosts[up]-earned)+' 星可解锁下一章':up<3?'下一章已解锁':'总进度 '+totalStars()+' / 90 星';
  const track=stages.slice(chapter*10,chapter*10+10);
  const focus=chapter===chapterOf(stageId)?stageId:track.find(s=>!book[s.id].best)?.id||track[0].id;
  return '<div class="mapHeading">'+title('湖畔试炼','flag')+'<span class="badge">'+starIcon()+totalStars()+' / 90</span></div>'+
    '<div class="mapHero"><canvas width="352" height="104" id="mapScene" aria-hidden="true"></canvas>'+
      '<button data-do="west" aria-label="上一章">'+ico('left')+'</button>'+
      '<div class="chapterWords"><span>第'+'一二三'[chapter]+'章</span><b>'+chapterNames[chapter]+'</b>'+
        '<span>'+starIcon()+earned+' / 30</span></div>'+
      '<button data-do="east" aria-label="下一章"'+(open?'':' data-focus')+'>'+ico('right')+'</button></div>'+
    '<div class="nodes">'+track.map(s=>{
      const slot=book[s.id],n=slot.best?.stars||0;
      return '<button data-stage="'+s.id+'" class="node'+(slot.save?' pending':'')+(s.id%10?'':' finale')+(n===3?' perfect':'')+
        '" aria-label="第 '+s.id+' 关 '+s.name+'，'+(open?n+' 星'+(s.limit?'，限时':'')+(slot.save?'，有进度':''):'未解锁')+
        '" '+(open?s.id===focus?'data-focus':'':'disabled')+'>'+
        (s.id%10===0?ico('crown'):s.limit?ico('clock'):'')+
        '<b>'+padNumber(s.id)+'</b>'+(open?starGroup(n):ico('lock'))+'</button>';
    }).join('')+'</div>'+
    '<div class="mapNote">'+(open?progress:ico('lock')+'上一章还需 '+need+' 星')+'</div>'+
    '<div class="mapFooter">'+btn('back','返回')+btn('questRules','试炼说明')+'</div>';
}
function queueHTML(items,active=false){
  return items.map((p,i)=>'<span data-item="'+p+'" class="pieceChip'+(i===0&&active?' current':'')+'" title="'+
    (i===0&&active?'手中方块，点按归位 (C)':pieceName(p))+'"><canvas width="56" height="56" aria-label="'+pieceName(p)+'"></canvas></span>').join('');
}
function renderQueue(root){
  for(const box of root.querySelectorAll('[data-item]')){
    const kind=box.dataset.item;
    paintQueue(box.firstElementChild,isNaN(+kind)?kind:+kind);
  }
}
function briefing(){
  const s=stages[stageId-1],slot=book[stageId];
  const sample=readAttempt(s);
  const order=s.queue.slice(sample.turn-(sample.busy?1:0));
  const lessons={
    1:'方块不会自己掉落。左右移动后，按空格或金色直落键。',
    4:'轻点棋盘或按 ↑ 旋转。消掉两行和同时消两行的星级不同。',
    6:'激光横扫落点所在行，上方方格会坍塌。一次落子连续消行就是连锁。',
    7:'消掉晶石所在的行，或直接用特殊方块击中晶石，就能收集它。',
    8:'这一关有倒计时。暂停、查看说明或等待消行都不扣时间。',
    11:'炸弹清除落点周围的九格。相邻方格和它们上方紧挨着的方格会下落。',
    12:'雷电清掉下方整列。与被清格子相邻的方格会带着上方堆叠一起下落。',
    16:'修复会优先填补底部被压住的空洞。如果没有空洞，就留下一个单格。'
  };
  const lesson=lessons[s.id];
  return '<div class="titleLine">'+title(levelTitle(s))+'</div>'+
    '<div class="briefing"><canvas id="miniBoard" aria-label="开局棋盘"></canvas><div class="briefInfo">'+
      '<div class="timePill">'+ico('clock')+(s.limit?'限时 '+sample.secondsLeft+' 秒':'不限时')+' · '+(slot.save?'余 ':'')+sample.remaining+' 步</div>'+
      '<div class="goals">'+goalList(s)+'</div>'+
      '<div class="queue">'+queueHTML(order)+'</div></div></div>'+
    (lesson&&!slot.best?'<div class="lesson">'+lesson+'</div>':'')+
    (slot.best?'<div class="bestRun">最佳 '+starGroup(slot.best.stars)+'　'+slot.best.steps+' 步 · '+resultTime(slot.best.ms)+'</div>':'')+
    '<div class="briefBtns">'+btn('launchQuest',slot.save?'继续挑战':'开始挑战',true)+
      (slot.save?btn('restartQuest','重来'):'')+btn('back','返回')+'</div>';
}
function goalList(s,g=null){
  return [ruleLabel(s.goal),ruleLabel(s.bonus),'不用提示和撤销'].map((line,i)=>
    '<div class="goalLine'+(g&&g.stars>=i+1?' hit':'')+'">'+starIcon()+line+(g&&g.stars>=i+1?ico('check'):'')+'</div>').join('');
}
function questHelp(){
  return title('试炼说明','flag')+
    '<p>方块按顺序出现，不会自动下落。轻点旋转，横滑移动，下甩直落。每直落一次算一步。点队列首枚或按 C 归位。</p>'+
    '<p>消掉晶石所在行或用特殊方块清掉它即可收集。一个方块连续触发多轮消行算连锁，一次消多行只算一轮。</p>'+
    '<p>达成首个目标立即通关，得一星。兼顾额外目标得两星，再做到不用提示和撤销得三星。可无限重试。</p>'+
    '<p>U 撤销，H 提示，R 重来，P 暂停。限时关只在可以操作时计时，撤销不退时间。</p>'+
    btn('guide','特殊方块图鉴')+btn('back','知道了',true);
}
function questPause(){
  return title('试炼暂停','pause')+'<div class="pausedLevel">'+levelTitle(game.stage)+'</div>'+
    btn('resume','继续挑战',true)+btn('layout',layoutLabel())+
    btn('restartQuest','重新挑战')+btn('help','试炼说明')+btn('settings','游戏设置')+
    btn('chooseQuest','保存并选关')+btn('home','保存并退出');
}
function questHint(){
  const advice=game.suggestion(),undo=game.turn-advice.from;
  return title('查看提示？','bulb')+
    '<p>提示会标出推荐落点，当前方块会归位。使用后本次挑战最高两星，重来可再争取三星。</p>'+
    (undo?'<p class="warn">当前走法偏离参考路线。继续将一起撤回 '+undo+' 步，已用时间保留。</p>':'')+
    btn('useHint',undo?'撤回 '+undo+' 步并提示':'显示提示',true)+btn('back','取消');
}
function clueHTML(){
  const {column,rotation}=game.guide;
  const position=rotation?'顺时针转 '+rotation+' 次，':'';
  return title('第 '+(game.turn+1)+' 步','bulb')+
    '<canvas width="56" height="56" id="clueShape" aria-label="推荐朝向"></canvas>'+
    '<p>'+game.stage.tip+'</p><p class="direct">'+position+'最左边对齐第 '+column+' 列。看棋盘上的金色标记。</p>'+
    btn('resume','查看落点',true);
}
function verdictHTML(){
  const won=game.outcome==='won',s=game.stage,timeout=game.outcome==='timeout';
  const next=won&&s.id<stages.length&&openChapter(book,chapterOf(s.id+1));
  const best=book[s.id].best;
  const heading=won?(game.stars===3&&totalStars()===90?'湖畔全星':game.stars===3?'完美通关':'挑战成功'):timeout?'时间到了':'再试一次';
  const detail=won?unlocked?'已解锁「'+chapterNames[chapterOf(s.id)+1]+'」':game.stars===3?
    '本章 '+chapterStars(book,chapterOf(s.id))+' / 30 星':game.stars===2?'重来一次，不用提示和撤销可得三星。':'额外目标是'+ruleLabel(s.bonus)+'。':
    timeout?'时间用完了，重来可重新计时。':game.remaining?'顶部没有空间放下一枚方块。':'方块已用完，还需'+goalLeft(game)+'。';
  return title(heading,won?'crown':'flag')+
    '<div class="levelName">'+levelTitle(s)+'</div>'+
    (won?'<div class="award">'+starGroup(game.stars)+'</div>':'')+
    '<div class="summary questSummary"><span>'+game.turn+' 步</span><span>'+resultTime(game.ms)+'</span>'+
       (best?'<span>最佳 '+best.stars+' 星</span>':'')+'</div>'+
    '<div class="verdictText">'+detail+'</div>'+
    '<div class="resultBtns">'+(next?btn('nextQuest','下一关',true):'')+
      (game.canUndo?btn('undo','撤销上一步',true):'')+
      btn('again','重新挑战',!game.canUndo&&!next)+btn('chooseQuest','返回选关')+'</div>';
}
function goalLeft(g){
  const [kind,n]=g.stage.goal,d=n-g.value(kind);
  switch(kind){
    case 'gems':return '收集 '+d+' 颗晶石';
    case 'remain':return '清掉 '+(-d)+' 格';
    case 'lines':return '消除 '+d+' 行';
    default:return ruleLabel(g.stage.goal);
  }
}
function questDialog(id){
  switch(id){
    case 'chapters':return mapHTML();
    case 'brief':return briefing();
    case 'questRules':return questHelp();
    case 'hint':return questHint();
    case 'clue':return clueHTML();
    case 'verdict':return verdictHTML();
    case 'questRestart':return title('重新挑战？')+'<p>这关将从第一步开始。最佳星级和其他关卡的进度都会保留。</p>'+btn('again','重新挑战',true)+btn('back','取消');
  }
}
function paintQuestDialog(id){
  if(id==='chapters')paintShore($('mapScene').getContext('2d'),chapter);
  if(id==='brief'){
    paintMiniBoard($('miniBoard'),readAttempt(stages[stageId-1]));
    renderQueue($('sheet'));
  }
  if(id==='clue')paintQueue($('clueShape'),game.power||game.p.id,game.guide.rotation);
}
function questBack(){
  switch(page){
    case 'chapters':if(mapOrigin)sheet(mapOrigin);else closeSheet();break;
    case 'questRules':sheet('chapters');break;
    case 'verdict':questMap();break;
    case 'brief':sheet('chapters');break;
    case 'hint':case 'clue':closeSheet();break;
    case 'questRestart':if(restartOrigin)sheet(restartOrigin);else closeSheet();break;
    default:return false;
  }
  return true;
}
function questAction(kind){
  switch(kind){
    case 'adventure':questMap(page);break;
    case 'west':changeChapter(-1);break;
    case 'east':changeChapter(1);break;
    case 'questRules':sheet('questRules');break;
    case 'launchQuest':beginQuest(false);break;
    case 'again':beginQuest(true);break;
    case 'restartQuest':restartOrigin=page;sheet('questRestart');break;
    case 'chooseQuest':questMap();break;
    case 'nextQuest':selectStage(stageId+1);break;
    case 'undo':
      if(inQuest()&&game.canUndo){
        if(modal.open)closeSheet();
        cancelInputs();sparks=[];trail=null;game.undo();sound('rewind');
        message('已撤销');
      }
      break;
    case 'hint':if(inQuest()&&playing()&&!game.busy)sheet('hint');break;
    case 'useHint':
      if(game.useHint()){sparks=[];trail=null;sound('hint');sheet('clue')}
      break;
    case 'center':if(inQuest()&&playing()&&game.act('center'))message('方块归位');break;
    default:return false;
  }
  return true;
}
function questKey(e){
  if(page==='chapters'){
    const k=e.code;
    if(k==='PageUp'||k==='PageDown'){changeChapter(k==='PageUp'?-1:1);return true}
    const offset={ArrowRight:1,ArrowLeft:-1,ArrowUp:-5,ArrowDown:5}[k];
    if(offset){
      if(e.target.matches('[data-stage]')){
        const dest=$('sheet').querySelector('[data-stage="'+(+e.target.dataset.stage+offset)+'"]');
        if(dest)dest.focus();else if(Math.abs(offset)===1)changeChapter(offset);
      }else changeChapter(Math.sign(offset));
      return true;
    }
  }
  if(!inQuest())return false;
  if(page==='verdict'&&e.code==='KeyU'&&game.canUndo){questAction('undo');return true}
  if(playing()){
    const act={KeyH:'hint',KeyU:'undo',KeyC:'center',KeyR:'restartQuest'}[e.code];
    if(act){questAction(act);return true}
  }
  return false;
}

// HUD renders only when a move, objective or displayed second changes.
function updateQuestClock(){
  if(!inQuest())return;
  const display=game.stage.limit?game.secondsLeft*1000:game.ms;
  const text=timeLabel(display);
  // A bonus can expire even on an untimed stage. Keep the distinction visible.
  const [kind,target]=game.stage.bonus;
  const missed=(kind==='seconds'&&game.ms>target*1000)||(kind==='steps'&&game.turn>=target&&!game.busy);
  $('qBonus').classList.toggle('missed',missed);
  const label=missed?'超出目标':game.assisted?'最高两星':'额外目标';
  if($('qExtra').textContent!==label)$('qExtra').textContent=label;
  if($('qTime').textContent!==text)$('qTime').textContent=text;
  $('qTime').parentNode.classList.toggle('urgent',game.stage.limit>0&&game.secondsLeft<=10);
}
function updateQuest(){
  const s=game.stage,[kind,target]=s.goal,value=game.value(kind);
  $('qChapter').textContent=chapterNames[chapterOf(s.id)]+' · '+padNumber(s.id);
  $('qTitle').textContent=s.name;
  $('qGoal').textContent=kind==='gems'?'收集晶石':ruleLabel(s.goal);
  $('qValue').textContent=kind==='remain'?'余 '+value+' 格':Math.min(target,value)+' / '+target;
  const ratio=kind==='remain'?1-(value-target)/(countCells(initialBoard(s))-target):value/target;
  $('goalBar').firstElementChild.style.width=Math.max(0,Math.min(100,ratio*100))+'%';
  $('qBonus').textContent=ruleLabel(s.bonus);
  $('qBonus').classList.toggle('met',!['steps','seconds'].includes(s.bonus[0])&&game.meets(s.bonus));
  const start=game.turn-(game.busy&&!game.over?1:0);
  const queue=$('qQueue'),index=s.id+'-'+start;
  if(queue.dataset.position!==index){
    queue.dataset.position=index;
    queue.innerHTML=queueHTML(s.queue.slice(start),true);
    renderQueue(queue);
  }
  $('qMoves').textContent='步数 '+game.turn+'/'+s.queue.length;
  $('undo').disabled=!game.canUndo;
  $('hint').disabled=game.busy;
  const clock=$('qTime').parentNode;
  clock.dataset.timed=String(!!s.limit);
  clock.title=s.limit?'剩余时间':'已用时间';
  clock.setAttribute('aria-label',clock.title);
  updateQuestClock();dirty=true;
}
