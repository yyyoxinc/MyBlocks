const modal=$('modal');
const storagePrefix='my-blocks.v1.';
let memory={},offlineStorage=false;
function load(key){
  // A write quota error may precede the first visit to the workshop. Existing
  // records can still be read. Never replace changes held only in memory.
  if(offlineStorage&&Object.hasOwn(memory,key))return memory[key];
  try{return memory[key]=localStorage.getItem(storagePrefix+key)}catch{offlineStorage=true;return memory[key]}
}
function write(key,value){
  memory[key]=value;
  if(offlineStorage)return;
  try{if(value===null)localStorage.removeItem(storagePrefix+key);else localStorage.setItem(storagePrefix+key,value)}
  catch{if(!offlineStorage)toast('浏览器限制存储，本次仅在页面内保存');offlineStorage=true}
}
function readObject(key){
  try{return JSON.parse(load(key))||{}}catch{return {}}
}
// A player who only tried V1.82 can keep playing at the official address.
// Never mix two profiles or alter any of the separately hosted trials.
function adoptTrialProfile(){
  const keys=['settings'];
  for(const prefix of ['','fun.'])for(const name of ['stats','save'])for(const {slot} of BOARDS)
    keys.push(prefix+name+(slot?'.'+slot:''));
  if(keys.some(k=>load(k)!==null)||offlineStorage)return;
  try{
    const profile=keys.map(k=>[k,localStorage.getItem('my-blocks.v1.82.'+k)]);
    for(const [key,value] of profile)if(value!==null)write(key,value);
  }catch{offlineStorage=true}
}
adoptTrialProfile();
const canVibrate=typeof navigator.vibrate==='function' && navigator.maxTouchPoints>0;
const settings={range:true,sensitivity:1,haptics:true,music:true,fx:true,muted:false,ghost:true,motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,...readObject('settings')};
settings.rightBoard=settings.rightBoard===true;
if(!Number.isInteger(settings.sensitivity)||!SENSITIVITY[settings.sensitivity])settings.sensitivity=1;
function vibrate(pattern){
  if(!canVibrate||!settings.haptics||document.hidden)return;
  try{navigator.vibrate(pattern)}catch{/* Some embedded browsers block haptics. */}
}
// V1.0 occupied the unsuffixed keys. Keep that slot for the mini board.
settings.mode=settings.mode==='fun'?'fun':'classic';
let mode=settings.mode;
const modeNames={classic:'经典',fun:'奇趣'};
const slotKey=(name,i,m=mode)=>(m==='fun'?'fun.':'')+name+(BOARDS[i].slot?'.'+BOARDS[i].slot:'');
const readSlots=m=>BOARDS.map((_,i)=>{
  const stats={score:0,lines:0,level:1,games:0,...readObject(slotKey('stats',i,m))};
  for(const k of Object.keys(stats))if(!Number.isSafeInteger(stats[k])||stats[k]<0)stats[k]=0;
  return {stats,save:load(slotKey('save',i,m))};
});
const allSlots={classic:readSlots('classic'),fun:readSlots('fun')};
let slots=allSlots[mode];
function selectMode(m){
  mode=m;slots=allSlots[m];
}
function makeGame(emit,save,size){
  return mode==='fun'?new FunGame(emit,save,size):new LakeGame(emit,save,size);
}
if(!Number.isInteger(settings.gear)||!RATES[settings.gear-1])settings.gear=2;
// Keep the stored preference compatible with older builds, even after a rollback.
const preferred=boardIndex(settings.size);
settings.size=preferred>=0?preferred:settings.size===undefined&&slots[0].save?0:1;
function saveSettings(){
  write('settings',JSON.stringify({...settings,size:BOARDS[settings.size].slot}));
}
let choice=settings.size;
let game=null,view='home',page='',back='',previousScreen='',newRecord=false;
let last=performance.now(),lastScene=-Infinity,dirty=true,toastTimer,bonusTimer;
let repeat=null,gesture=null,lastSlide=-Infinity;
const padNumber=(n,k=2)=>String(n).padStart(k,'0');
const playing=()=>view==='game'&&!modal.open&&!game.over;
function toast(s){
  $('toast').textContent=s;$('toast').hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2400);
}
function remember(){
  if(game&&!game.over){
    if(inQuest()){rememberQuest();return}
    slots[game.size].save=game.snapshot();write(slotKey('save',game.size),slots[game.size].save);
  }
}
function update(){
  if(!game)return;
  if(inQuest()){updateQuest();return}
  $('points').textContent=padNumber(game.score,5);
  $('points').style.fontSize=game.score>99999?'.9em':'';
  $('lines').textContent=padNumber(game.lines);
  $('level').textContent=padNumber(game.level);
  const fun=game instanceof FunGame;
  const star=$('star');
  star.classList.toggle('ready',game.energy===game.capacity);
  star.title=(fun?'选择技能':'星光补位')+' '+game.energy+'/'+game.capacity+' (X)';
  star.setAttribute('aria-label',star.title);
  if($('meter').children.length!==game.capacity)$('meter').innerHTML='<em></em>'.repeat(game.capacity);
  $('purple').hidden=!fun;
  if(fun){
    const bar=$('purple');
    if(game.nextPower&&!bar.classList.contains('charged')&&settings.motion)
      bar.animate([{filter:'brightness(1)'},{filter:'brightness(1.8) drop-shadow(0 0 6px #ed96ff)'},{filter:'brightness(1)'}],{duration:560});
    bar.classList.toggle('charged',Boolean(game.nextPower));
    $('specialText').textContent=game.power?powerNames[game.power]+'方块':'奇趣 '+game.progress+'/'+game.target;
    $('track').firstElementChild.style.width=(game.progress/game.target*100)+'%';
  }
  $('nextLabel').textContent=game.nextPower?'下个·'+powerNames[game.nextPower]:'下一个';
  [...$('meter').children].forEach((e,i)=>e.classList.toggle('on',i<game.energy));
  paintNext(game.next,game.nextPower);
  dirty=true;
}
function message(text){
  const b=$('bonus');b.textContent=text;
  b.getAnimations().forEach(a=>a.cancel());
  if(settings.motion)b.animate([{transform:'translateY(15px)'},{transform:'translateY(-7px)'},{opacity:0}],{duration:930});
  clearTimeout(bonusTimer);bonusTimer=setTimeout(()=>b.textContent='',910);
}
function event(name,data){
  if(name==='end'&&inQuest()){finishQuest();return}
  const fx=settings.motion;
  if(name==='left'||name==='right'){
    // A single swipe can cross dozens of columns in one frame.
    const now=performance.now();
    if(game.width<20||now-lastSlide>=45){sound(name);lastSlide=now}
    dirty=true;
    return;
  }
  if(name==='strike'){
    cancelInputs();
    vibrate({bomb:[35,25,55],bolt:[12,18,12,18,24],laser:[55],repair:[18,32,18]}[data]);
    sound(data);
    if(fx&&data==='bomb')$('well').animate([{translate:'0 0'},{translate:'-3px 2px'},{translate:'3px -2px'},{translate:'-2px 1px'},{translate:'0 0'}],{duration:240});
  }
  if(name==='cast'){sound('star');message(powerNames[data]+'就绪')}
  if(name==='impact'){
    if(data.bonus&&!inQuest())message(powerNames[data.kind]+' +'+data.bonus);
    if(fx)burst(game.p.x*16+8,game.p.y*16+8,[powerColors[data.kind],'#fffadd'],data.kind==='bomb'?32:12);
  }
  if(name==='place'){
    gesture=null;
    vibrate(12);
  }
  if(name==='clear')vibrate(game.combo>1||data.count>1?[22,30,28]:28);
  if(name==='end')vibrate(85);
  if(name==='trail'&&fx)trail={...data,p:{...data.p},time:155};
  if(name==='place'&&fx)for(const [x,y] of data.cells)burst((data.x+x)*16+8,(data.y+y+1)*16,tints[data.id],3);
  if(name==='flash'&&fx)for(const row of data)for(let i=0;i<game.width;i++)burst(i*16+8,row*16+8,['#fff8ce','#ffd050','#ff9490'],7);
  if(name==='clear'){
    const lead=data.chain>1?data.chain+' 连锁 ×'+data.multiplier:data.level?'等级提升':data.charged?'星光已满':game.combo>1?game.combo+' 连击':data.count>1?data.count+' 行':'';
    if(!inQuest())message(lead+' +'+data.bonus);
    else if(data.chain>1||data.count>1)message(data.chain>1?data.chain+' 连锁':data.count+' 行同消');
    sound(data.level?'level':'clear',game.combo-1);
  }else sound(name);
  if(name==='star'){
    if(fx)burst(game.p.x*16+8,game.p.y*16+8,['#fffbc4','#ffda4a'],19);
    message('星光补位');
  }
  if(name==='save')remember();
  if(name==='end'){
    const {stats}=slots[game.size];
    newRecord=game.score>stats.score;
    stats.score=Math.max(stats.score,game.score);stats.lines=Math.max(stats.lines,game.lines);
    stats.level=Math.max(stats.level,game.level);stats.games++;
    write(slotKey('stats',game.size),JSON.stringify(stats));
    slots[game.size].save=null;write(slotKey('save',game.size),null);
    sheet('end');
  }
  update();
}
const layoutLabel=()=>settings.rightBoard?'棋盘移到左侧':'棋盘移到右侧';
function syncUI(){
  $('game').classList.toggle('rightBoard',settings.rightBoard);
  $('homeStars').textContent=totalStars()+'/90';
  document.body.classList.toggle('still',!settings.motion);
  chapterBackground(inQuest()?chapterOf(game.stage.id):null);
  $('layout').title=layoutLabel()+' (L)';
  $('layout').setAttribute('aria-label',layoutLabel());
  $('mute').firstElementChild.innerHTML=svg(settings.muted?'silent':'sound');
  $('mute').setAttribute('aria-pressed',String(settings.muted));
  $('full').hidden=!document.fullscreenEnabled;
  $('full').firstElementChild.innerHTML=svg(document.fullscreenElement?'shrink':'full');
  const {save}=allSlots[settings.mode][settings.size];
  $('start').lastElementChild.textContent=save?'继续游戏':'开始游戏';
  $('fresh').hidden=!save;
  $('pause').hidden=view==='home';
  $('game').hidden=view!=='game';$('home').hidden=view!=='home';
  $('mainNav').hidden=view==='studio';
  applyVolume();
}
function cancelInputs(){
  repeat=null;gesture=null;dirty=true;
  document.querySelectorAll('.pushed').forEach(b=>b.classList.remove('pushed'));
}
function closeSheet(){
  cancelInputs();
  modal.close();page='';last=performance.now();
  document.activeElement?.blur();
}
function start(fresh){
  cancelInputs();
  if(modal.open)closeSheet();
  const {save}=slots[choice];
  settings.size=choice;settings.mode=mode;
  saveSettings();
  if(!fresh&&save){
    try{
      game=makeGame(event,save,choice);
      if(game.size!==choice)throw Error('棋盘与存档不匹配');
    }catch{game=makeGame(event,null,choice);toast('旧存档无法读取，已开启新的一局')}
  }else game=makeGame(event,null,choice);
  mountGame();
}
function mountGame(){
  cancelInputs();
  const canvas=$('board');
  const scale=game.width>=50?1:game.width>=20?2:3;
  canvas.width=game.width*CELL*scale;canvas.height=game.height*CELL*scale;
  canvas.style.setProperty('--ratio',game.width/game.height);
  canvas.setAttribute('aria-label',game.width+' 列 '+game.height+' 行棋盘');
  $('game').classList.toggle('fun',!inQuest()&&mode==='fun');
  $('game').classList.toggle('challenge',inQuest());
  document.querySelector('[data-act=soft]').setAttribute('aria-label',inQuest()?'下移':'加速');
  $('questHud').hidden=!inQuest();
  $('game').setAttribute('aria-label',inQuest()?'挑战模式 '+levelTitle(game.stage):modeNames[mode]+'模式');
  view='game';sparks=[];trail=null;last=performance.now();
  lastScene=-Infinity;
  $('bonus').textContent='';clearTimeout(bonusTimer);document.activeElement?.blur();
  syncUI();update();remember();beat=0;sound('start');
}
function home(){
  remember();closeSheet();game=null;view='home';syncUI();beat=0;lastScene=-Infinity;
}
function btn(action,text,gold=false){return '<button data-do="'+action+'" class="'+(gold?'gold':'')+'">'+text+'</button>'}
function title(text,icon){return '<h2 id="heading">'+(icon?'<i>'+svg(icon)+'</i>':'')+text+'</h2>'}
function summary(s){
  return '<div class="result">'+padNumber(s.score,5)+'</div><div class="summary"><span>消行 '+s.lines+'</span><span>等级 '+s.level+'</span></div>';
}
function sizePicker(){
  return '<div class="boards" role="group" aria-label="棋盘规格">'+BOARDS.map((b,i)=>
    '<button data-size="'+i+'"><canvas width="'+b.width*4+'" height="'+b.height*4+'" aria-hidden="true"></canvas>'+
    '<b>'+b.name+'</b><span>'+b.width+'×'+b.height+'</span></button>').join('')+'</div>';
}
function showSize(i){
  choice=i;
  const {save,stats}=slots[i];
  $('sheet').querySelectorAll('[data-size]').forEach((button,n)=>{
    button.setAttribute('aria-pressed',String(n===i));
    const c=button.querySelector('canvas').getContext('2d');
    const {width,height}=BOARDS[n];
    rect(c,0,0,width*4,height*4,'#1c1736');
    // On the setup screen, show the actual stack if the player has a saved run.
    let savedBoard=null;
    if(page==='setup'&&slots[n].save){
      try{
        const run=makeGame(()=>{},slots[n].save,n);
        if(run.size===n)savedBoard=run.board;
      }catch{/* Invalid saves are handled on launch. */}
    }
    button.classList.toggle('hasSave',Boolean(savedBoard));
    const colors=['#55ddd4','#ffd44e','#ec85fa','#ff797f'];
    const unit=Math.ceil(width/14);
    for(let x=0;x<width;x++)for(let y=0;y<height;y++){
      const depth=[3,3,1,2,0,1,3,4,1,0,2,4][Math.floor(x/unit)%12]*unit;
      const dx=Math.floor((x-width/2)/unit),dy=Math.floor(y/unit);
      const fill=y>=height-depth||((dx===-1||dx===0)&&dy===4)||(dx===0&&dy===5);
      const color=savedBoard?tints[savedBoard[y][x]-1]?.[2]:fill?colors[n]:null;
      const side=width>=20&&color?4:3;
      rect(c,x*4,y*4,side,side,color||'#493658');
    }
  });
  if(page==='records'){
    $('record').innerHTML=summary(stats)+'<div>已完成 '+stats.games+' 局</div>';
  }else{
    $('launch').innerHTML='<button class="gold" id="go" data-do="go"><i>'+svg('play')+'</i>'+
      (save?'继续游戏':'开始游戏')+'</button>'+(save?btn('new','重新开始'):'');
  }
}
const speedNames=['悠闲','标准','快速','死亡','启示录'];
function speedPicker(){
  return '<div class="speedLabel">下落速度 <span id="rate" aria-live="polite"></span></div>'+
    '<div id="speeds" role="group" aria-label="下落速度">'+RATES.map((v,i)=>
      '<button data-gear="'+(i+1)+'" aria-label="'+(i+1)+'档，'+speedNames[i]+' '+v+' 倍速">'+(i+1)+'</button>').join('')+'</div>';
}
function showSpeed(){
  const gear=settings.gear;
  const rate=$('rate');
  rate.innerHTML='<b>'+speedNames[gear-1]+'</b> · <b>'+RATES[gear-1]+'x</b>';
  rate.dataset.tier=gear;
  $('speeds').querySelectorAll('button').forEach(b=>{
    const active=+b.dataset.gear===gear;
    b.classList.toggle('gold',active);
    b.setAttribute('aria-pressed',String(active));
  });
}
function setSpeed(gear){
  settings.gear=gear;
  saveSettings();
  showSpeed();
  $('speeds').children[gear-1].focus();
  sound('open');
}
function sensitivityPicker(){
  return '<div class="speedLabel">触控灵敏度</div><div id="sensitivity" role="group" aria-label="触控灵敏度">'+
    SENSITIVITY.map(({name},i)=>'<button data-sense="'+i+'">'+name+'</button>').join('')+'</div>';
}
function showSensitivity(){
  $('sensitivity').querySelectorAll('button').forEach(b=>{
    const selected=+b.dataset.sense===settings.sensitivity;
    b.classList.toggle('gold',selected);
    b.setAttribute('aria-pressed',String(selected));
  });
}
function modePicker(){
  return title('选择模式')+['classic','fun'].map(m=>
    '<button class="modeCard" data-mode="'+m+'"><canvas width="64" height="48" aria-hidden="true"></canvas>'+
    '<span><b>'+modeNames[m]+'模式</b><small>'+(m==='fun'?'特殊方块 · 连带坍塌':'星光补位 · 经典消行')+'</small></span>'+
    '<i>'+svg('play')+'</i></button>').join('')+
    '<button class="modeCard" data-mode="challenge"><canvas width="64" height="48" aria-hidden="true"></canvas>'+
    '<span><b>挑战模式</b><small>湖畔试炼 · '+totalStars()+'/90 星</small></span><i>'+svg('play')+'</i></button>'+
    btn('guide','奇趣方块图鉴')+btn('back','返回');
}
function modeTabs(){
  return '<div class="tabs">'+Object.entries(modeNames).map(([m,label])=>
    '<button data-records="'+m+'" aria-pressed="'+(mode===m)+'" class="'+(mode===m?'gold':'')+'">'+label+'模式</button>').join('')+'<button data-do="adventure">挑战模式</button></div>';
}
function skillCards(size,choose){
  const {radius,columns,repairs}=powerRules[size],side=radius*2+1;
  const wait=choose?game.laserWait:0;
  const desc=choose?['炸开 '+side+'×'+side,'向下清 '+columns+' 列','清行，上方坍塌','补至多 '+repairs+' 格']:
    ['清理周围方块','清理下方竖列','清行，上方坍塌','填补底部空洞'];
  if(wait)desc[2]='再用其他技能 '+wait+' 次';
  const tag=choose?'button':'div';
  return '<div class="powers">'+powers.map((kind,i)=>
    '<'+tag+(wait&&kind==='laser'?' disabled':'')+' class="powerCard" data-power="'+kind+'" style="--accent:'+powerColors[kind]+'">'+
    (choose?'<kbd>'+(i+1)+'</kbd>':'')+'<canvas width="48" height="48" aria-hidden="true"></canvas><b>'+powerNames[kind]+'</b><span>'+desc[i]+'</span></'+tag+'>').join('')+'</div>';
}
function sheet(id){
  const old=page;
  if(old!=='guide'&&['settings','help','records','setup'].includes(id))back=old==='pause'?'pause':'';
  if(id==='confirm'||id==='guide')previousScreen=old;
  if(id==='modes')back='';
  if(playing())remember();
  cancelInputs();page=id;
  let html=questDialog(id);
  if(!html)switch(id){
    case 'modes':html=modePicker();break;
    case 'skills':
      html=title('选择技能','star')+skillCards(game.size,true)+
        '<p>已暂停。点选技能或按 1 至 4，替换手中的方块。取消可保留能量。</p>'+btn('back','取消');break;
    case 'guide':
      if(inQuest()||old==='questRules'){
        html=title('试炼方块图鉴')+skillCards(inQuest()?game.size:0,false)+
          '<p>炸弹、雷电会带动命中格的四邻和它们上方相连的堆叠。激光即使扫空也让整行上方坍塌。</p>'+
          '<p>修复从底部填暗洞，迷你最多补 2 格，标准最多补 3 格。没有洞时留下一格。试炼按队列出块，没有充能技能。</p>'+btn('back','返回');break;
      }
      html=title('奇趣方块图鉴')+skillCards(choice,false)+
        '<p>首枚特殊方块排第 7。炸弹和雷电让被清方格上下左右的邻格，以及邻格正上方连续堆叠的方格下落。连锁最高 5 倍。</p>'+
        '<p>激光清行只计格分，扫空也让上方坍塌。满星点星星或按 X 选技能，技能不充能。主动激光用后需再用 4 次其他技能。</p>'+btn('back','返回');break;
    case 'setup':
      html=title(modeNames[mode]+' · 选择棋盘')+sizePicker()+speedPicker()+
        '<div id="launch"></div>'+btn('back','返回');break;
    case 'pause':
      if(inQuest()){html=questPause();break}
      html=title(mode==='fun'?'奇趣 · 暂停':'已暂停','pause')+speedPicker()+btn('resume','继续游戏',true)+
        btn('layout',layoutLabel())+btn('new','重新开始')+
        btn('settings','游戏设置')+btn('help','玩法说明')+btn('home','保存并退出');break;
    case 'confirm':
      html=title('重新开始？')+'<p>仅覆盖'+modeNames[mode]+'模式「'+BOARDS[choice].name+'」棋盘的本局进度。最高纪录和其他棋盘的进度会保留。</p>'+btn('yes','开始新的一局',true)+btn('cancel','取消');break;
    case 'end':
      html=title(newRecord?'新纪录！':'本局结束',newRecord?'cup':'star')+summary(game)+
        btn('yes','再来一局',true)+btn('home','返回主菜单');break;
    case 'settings':
      html=title('游戏设置','gear')+(inQuest()?'':speedPicker())+sensitivityPicker();
      for(const [name,label] of Object.entries({music:'背景音乐',fx:'游戏音效',ghost:'落点提示',range:'特殊方块范围预览',motion:'动态效果'}))
        html+=btn(name,label+'<span>'+(settings[name]?'开启':'关闭')+'</span>').replace('class=""','class="row" aria-pressed="'+settings[name]+'"');
      html+=canVibrate?'<button class="row" data-do="haptics" aria-pressed="'+settings.haptics+'">震动反馈<span>'+(settings.haptics?'开启':'关闭')+'</span></button>':
        '<div class="noHaptics">当前设备不支持震动</div>';
      if(settings.muted)html+=btn('unmute','解除静音');
      html+=btn('back','返回',true);break;
    case 'records':
      html=title('最高纪录','cup')+modeTabs()+sizePicker()+'<div id="record"></div>'+
        '<p>各模式和棋盘独立，五档共用纪录。</p>'+btn('back','返回',true);break;
    case 'help':
      if(inQuest()){html=questHelp();break}
      html=title('玩法说明','help')+
        '<p>把一行填满即可消除，不限颜色。每消 10 行加速一级，最高 10 级。顶端放不下新方块时结束。</p>'+
        '<p>棋盘越宽，下落越快。各档倍速以当前棋盘的二档（1x）为准。</p>'+
        '<p>★ 经典消 4 行可缩为单格。奇趣按棋盘分别消 6、5、4、3 行可选技能。点星星或按 X 使用。</p>'+
        '<p>轻点旋转，横滑移动，慢拖加速，快滑向下直落。可以先横移再向下甩，转向后锁定列。若容易误移，在设置里调低触控灵敏度。</p>'+
        '<p>← → 移动　↑ / Z 正反转<br>↓ 加速　空格 直落　P 暂停<br>R 重开　M 静音　F 全屏<br>双箭头或 L 切换棋盘位置</p>'+btn('guide','奇趣方块图鉴')+btn('back','知道了',true);break;
  }
  modal.dataset.page=id;
  modal.dataset.chapter=chapter;
  $('sheet').innerHTML=html;
  paintQuestDialog(id);
  if(id==='records'||id==='setup')showSize(choice);
  if(id==='modes'||id==='skills'||id==='guide')paintCards();
  if($('speeds'))showSpeed();
  if($('sensitivity'))showSensitivity();
  if(!modal.open)modal.showModal();
  $('sheet').scrollTop=0;
  const focus={hint:'[data-do=back]',questRestart:'[data-do=back]',modes:'[data-mode='+settings.mode+']',guide:'[data-do=back]',setup:'#go',confirm:'[data-do=cancel]',pause:'[data-do=resume]',records:'[data-size][aria-pressed=true]',settings:'[data-gear][aria-pressed=true]'};
  const target=$('sheet').querySelector('[data-focus]')||
    (focus[id]&&$('sheet').querySelector(focus[id]))||$('sheet').querySelector('button:not(:disabled)');
  target?.focus({preventScroll:true});
}
function backOut(){
  if(questBack())return;
  if(page==='pause'||page==='skills')closeSheet();
  else if(page==='guide')sheet(previousScreen);
  else if(page==='setup')sheet('modes');
  else if(page==='end')home();
  else if(page==='confirm'&&previousScreen)sheet(previousScreen);
  else if(back==='pause')sheet('pause');
  else closeSheet();
}
modal.addEventListener('cancel',e=>{e.preventDefault();backOut()});
function doAction(action){
  unlock();
  if(!['mute','start','yes','undo','useHint','again','launchQuest'].includes(action))sound('open');
  if(questAction(action))return;
  switch(action){
    case 'studio':enterWorkshop();break;
    case 'start':
      choice=settings.size;selectMode(settings.mode);
      if(slots[choice].save)start(false);else sheet('modes');
      break;
    case 'setup':case 'records':
      choice=settings.size;selectMode(settings.mode);
      sheet(action==='setup'?'modes':'records');break;
    case 'guide':sheet('guide');break;
    case 'go':start(false);break;
    case 'yes':start(true);break;
    case 'layout':
      cancelInputs();
      settings.rightBoard=!settings.rightBoard;
      syncUI();saveSettings();
      if(page==='pause')closeSheet();
      if(view==='home')toast(settings.rightBoard?'棋盘在右侧':'棋盘在左侧');
      break;
    case 'resume':closeSheet();break;
    case 'new':if(inQuest())questAction('restartQuest');else sheet('confirm');break;
    case 'cancel':case 'back':backOut();break;
    case 'home':home();break;
    case 'pause':case 'help':case 'settings':sheet(action);break;
    case 'full':
      (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())
        .catch(()=>toast('当前浏览器不支持全屏'));break;
    case 'unmute': {
      doAction('mute');
      const parent=back;sheet('settings');back=parent;
      break;
    }
    case 'mute':
      settings.muted=!settings.muted;syncUI();sound('open');
      saveSettings();break;
    case 'music':case 'fx':case 'ghost':case 'range':case 'motion':case 'haptics':
      if(action==='motion'){sparks=[];trail=null}
      settings[action]=!settings[action];
      if(action==='haptics'&&settings.haptics)vibrate(18);
      if(['fx','music'].includes(action)&&settings[action])settings.muted=false;
      saveSettings();dirty=true;lastScene=-Infinity;
      const returnTo=back;sheet('settings');back=returnTo;
      modal.querySelector('[data-do='+action+']').focus();syncUI();break;
  }
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b||b.disabled)return;
  if(b.dataset.mode==='challenge'){sound('open');questMap('modes')}
  else if(b.dataset.stage){sound('open');selectStage(+b.dataset.stage)}
  else if(b.dataset.mode){selectMode(b.dataset.mode);sound('open');sheet('setup')}
  else if(b.dataset.records){selectMode(b.dataset.records);sound('open');sheet('records')}
  else if(b.dataset.power&&page==='skills'){if(game.cast(b.dataset.power))closeSheet()}
  else if(b.hasAttribute('data-size')){showSize(+b.dataset.size);b.focus();sound('open')}
  else if(b.hasAttribute('data-sense')){
    settings.sensitivity=+b.dataset.sense;
    saveSettings();
    showSensitivity();b.focus();sound('open');
  }
  else if(b.dataset.gear)setSpeed(+b.dataset.gear);
  else if(b.dataset.do)doAction(b.dataset.do);
  else if(b.dataset.act==='star'||(b.dataset.act&&e.detail===0))action(b.dataset.act);
  if(!modal.open&&e.detail>0)b.blur();
});
function action(kind){
  if(!playing())return;
  if(inQuest()&&kind==='star')return;
  if(kind==='star'&&game instanceof FunGame){
    if(game.busy)return;
    if(game.power)message('请先落下特殊方块');
    else if(game.energy<game.capacity)message('再消 '+(game.capacity-game.energy)+' 行充能');
    else sheet('skills');
    return;
  }
  const acted=game.act(kind);
  if(acted&&kind==='drop'&&inQuest())remember();
  if(!acted&&kind==='star'&&!game.busy)
    message(game.energy<4?'再消 '+(4-game.energy)+' 行充能':'已经是单格');
}
const keymap={ArrowLeft:'left',ArrowRight:'right',ArrowDown:'soft',ArrowUp:'cw',KeyZ:'ccw',Space:'drop',KeyX:'star'};
function press(kind,source){
  action(kind);
  if(['left','right','soft'].includes(kind))repeat={kind,source,count:0,next:performance.now()+(kind==='soft'?58:165)};
}
document.addEventListener('keydown',e=>{
  if(view==='studio')return;
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.repeat&&['Space','Enter','ArrowDown','ArrowUp','ArrowRight','ArrowLeft'].includes(e.code))e.preventDefault();
  if(e.repeat)return;
  unlock();
  const k=e.code;
  if(questKey(e)){e.preventDefault();return}
  if(k==='KeyL'&&(!modal.open||page==='pause')){e.preventDefault();doAction('layout');return}
  if(modal.open){
    if(page==='skills'&&/^[1-4]$/.test(e.key)){
      e.preventDefault();modal.querySelectorAll('[data-power]')[+e.key-1].click();return;
    }
    if($('speeds') && /^[1-5]$/.test(e.key)){
      e.preventDefault();setSpeed(+e.key);
      if(page==='setup')$('go').focus();
      if(page==='pause')modal.querySelector('[data-do=resume]').focus();
      return;
    }
    if((k==='ArrowLeft'||k==='ArrowRight')&&e.target.matches('[data-size],[data-gear],[data-sense],[data-power],[data-records]')){
      e.preventDefault();
      const group=[...e.target.parentElement.children].filter(b=>!b.disabled);
      group[(group.indexOf(e.target)+(k==='ArrowLeft'?-1:1)+group.length)%group.length].click();
      return;
    }
    if(k==='KeyP'&&page==='pause'){e.preventDefault();closeSheet()}
    else if(k==='KeyM'){doAction('mute');if(page==='settings'){const ret=back;sheet('settings');back=ret}}
    return;
  }
  if(k==='KeyM')doAction('mute');
  else if(k==='KeyF'&&!$('full').hidden)doAction('full');
  else if(e.target.closest('button')&&(k==='Space'||k==='Enter'))return;
  else if(view==='home'&&(k==='Enter'||k==='Space')){e.preventDefault();doAction('start')}
  else if(playing()){
    if(k==='KeyR')doAction('new');
    else if(k==='Escape'||k==='KeyP'){e.preventDefault();doAction('pause')}
    else if(keymap[k]){e.preventDefault();press(keymap[k],k)}
  }
});
document.addEventListener('keyup',e=>{if(repeat?.source===e.code)repeat=null});
document.addEventListener('pointerdown',unlock,{passive:true});
$('qQueue').addEventListener('click',e=>{
  if(e.target.closest('.current'))questAction('center');
});
$('pad').addEventListener('pointerdown',e=>{
  const b=e.target.closest('[data-act]');
  if(!b||!playing())return;
  e.preventDefault();b.setPointerCapture(e.pointerId);b.classList.add('pushed');press(b.dataset.act,e.pointerId);
});
function release(e){
  if(e.pointerId===repeat?.source)repeat=null;
  e.target.closest('.pushed')?.classList.remove('pushed');
}
document.addEventListener('pointerup',release);document.addEventListener('pointercancel',release);
$('board').addEventListener('pointerdown',e=>{
  if(!playing()||game.busy||gesture||e.button!==0)return;
  $('board').setPointerCapture(e.pointerId);
  const cell=$('board').getBoundingClientRect().width/game.width;
  gesture=new BoardSwipe(e.clientX,e.clientY,e.timeStamp,cell,settings.sensitivity,game.width);
  gesture.id=e.pointerId;
});
function trackSwipe(e){
  if(!gesture||gesture.id!==e.pointerId||!playing())return;
  const finish=e.type==='pointerup';
  const ready=gesture.ready;
  const moves=gesture.sample(e.clientX,e.clientY,e.timeStamp,finish);
  if(ready!==gesture.ready||finish)dirty=true;
  if(finish)gesture=null;
  for(const kind of moves)action(kind);
}
function cancelSwipe(e){
  if(gesture?.id===e.pointerId){gesture=null;dirty=true}
}
$('board').addEventListener('pointermove',trackSwipe);
$('board').addEventListener('pointerup',trackSwipe);
$('board').addEventListener('pointercancel',cancelSwipe);
$('board').addEventListener('lostpointercapture',cancelSwipe);
function leave(){
  cancelInputs();
  if(playing())sheet('pause');
  remember();
}
window.addEventListener('blur',leave);
window.addEventListener('pagehide',leave);
document.addEventListener('visibilitychange',()=>{if(document.hidden)leave()});
document.addEventListener('fullscreenchange',syncUI);
window.addEventListener('resize',()=>{lastScene=-Infinity;dirty=true;if(inQuest())chapterBackground(chapterOf(game.stage.id))});
function loop(now){
  if(view==='studio'){
    workshopView.frame(now);requestAnimationFrame(loop);return;
  }
  const elapsed=Math.max(0,now-last),dt=Math.min(80,elapsed);last=now;
  if(now-lastScene>70&&(settings.motion||lastScene===-Infinity)){
    if(inQuest())lakeLights(settings.motion?now:0);else scenery(settings.motion?now:0);
    if(view==='home')friends(settings.motion?now:300);
    lastScene=now;
  }
  music(playing()?(inQuest()?2:1):0);
  if(playing()){
    if(repeat&&now>=repeat.next){
      const held=repeat;
      action(held.kind);
      held.count++;
      const fast=game.width>=20&&held.count>=3;
      held.next=now+(held.kind==='soft'?39:fast?(game.width>=50?28:46):69);
    }
    const y=game.p.y;
    if(settings.motion&&(game.power||game.nextPower)&&Math.floor(now/120)!==Math.floor((now-dt)/120)){
      dirty=true;
      if(!inQuest()&&game.nextPower)paintNext(game.next,game.nextPower);
    }
    if(inQuest()){game.tick(elapsed);updateQuestClock()}
    else game.tick(dt,settings.gear);
    if(y!==game.p.y||game.busy||sparks.length||trail)dirty=true;
  }
  if(dirty&&view==='game'){
    paintBoard(game,dt,settings.motion);dirty=false;
  }
  requestAnimationFrame(loop);
}
readBook();decorate();syncUI();friends(300);
logo();
if(offlineStorage)toast('存储不可用，离开页面后进度可能丢失');
requestAnimationFrame(loop);
