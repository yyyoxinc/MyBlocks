const modal=$('modal');
const storagePrefix='my-blocks.v1.';
let memory={},offlineStorage=false;
function load(key){
  if(offlineStorage)return memory[key];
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
const settings={music:true,fx:true,muted:false,ghost:true,motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,...readObject('settings')};
// V1.0 occupied the unsuffixed keys. Keep that slot for the mini board.
const slotKey=(name,i)=>i===0?name:name+'.'+i;
const slots=BOARDS.map((_,i)=>{
  const stats={score:0,lines:0,level:1,games:0,...readObject(slotKey('stats',i))};
  for(const k of Object.keys(stats))if(!Number.isSafeInteger(stats[k])||stats[k]<0)stats[k]=0;
  return {stats,save:load(slotKey('save',i))};
});
if(!Number.isInteger(settings.gear)||!RATES[settings.gear-1])settings.gear=2;
if(!Number.isInteger(settings.size)||!BOARDS[settings.size])settings.size=slots[0].save?0:1;
let choice=settings.size;
let game=null,view='home',page='',back='',previousScreen='',newRecord=false;
let last=performance.now(),lastScene=-Infinity,dirty=true,toastTimer,bonusTimer;
let repeat=null,gesture=null;
const padNumber=(n,k=2)=>String(n).padStart(k,'0');
const playing=()=>view==='game'&&!modal.open&&!game.over;
function toast(s){
  $('toast').textContent=s;$('toast').hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2400);
}
function remember(){
  if(game&&!game.over){
    slots[game.size].save=game.snapshot();write(slotKey('save',game.size),slots[game.size].save);
  }
}
function update(){
  if(!game)return;
  $('points').textContent=padNumber(game.score,5);
  $('points').style.fontSize=game.score>99999?'.9em':'';
  $('lines').textContent=padNumber(game.lines);
  $('level').textContent=padNumber(game.level);
  $('star').classList.toggle('ready',game.energy===4);
  $('star').setAttribute('aria-label','星光补位 '+game.energy+'/4');
  [...$('meter').children].forEach((e,i)=>e.classList.toggle('on',i<game.energy));
  paintNext(game.next);
  dirty=true;
}
function message(text){
  const b=$('bonus');b.textContent=text;
  b.getAnimations().forEach(a=>a.cancel());
  if(settings.motion)b.animate([{transform:'translateY(15px)'},{transform:'translateY(-7px)'},{opacity:0}],{duration:930});
  clearTimeout(bonusTimer);bonusTimer=setTimeout(()=>b.textContent='',910);
}
function event(name,data){
  const fx=settings.motion;
  if(name==='place')gesture=null;
  if(name==='trail'&&fx)trail={...data,p:{...data.p},time:140};
  if(name==='place'&&fx)for(const [x,y] of data.cells)burst((data.x+x)*16+8,(data.y+y+1)*16,tints[data.id],3);
  if(name==='flash'&&fx)for(const row of data)for(let i=0;i<game.width;i++)burst(i*16+8,row*16+8,['#fff8ce','#ffd050','#ff9490'],7);
  if(name==='clear'){
    const lead=data.level?'等级提升':data.charged?'星光已满':game.combo>1?game.combo+' 连击':data.count>1?data.count+' 行':'';
    message(lead+' +'+data.bonus);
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
function syncUI(){
  $('mute').firstElementChild.innerHTML=svg(settings.muted?'silent':'sound');
  $('mute').setAttribute('aria-pressed',String(settings.muted));
  $('full').hidden=!document.fullscreenEnabled;
  $('full').firstElementChild.innerHTML=svg(document.fullscreenElement?'shrink':'full');
  const {save}=slots[settings.size];
  $('start').lastElementChild.textContent=save?'继续游戏':'开始游戏';
  $('fresh').hidden=!save;
  $('pause').hidden=view==='home';
  $('game').hidden=view==='home';$('home').hidden=view!=='home';
  applyVolume();
}
function cancelInputs(){
  repeat=null;gesture=null;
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
  settings.size=choice;
  write('settings',JSON.stringify(settings));
  if(!fresh&&save){
    try{
      game=new LakeGame(event,save);
      if(game.size!==choice)throw Error('棋盘与存档不匹配');
    }catch{game=new LakeGame(event,null,choice);toast('旧存档无法读取，已开启新的一局')}
  }else game=new LakeGame(event,null,choice);
  const canvas=$('board');
  canvas.width=game.width*CELL*3;canvas.height=game.height*CELL*3;
  canvas.style.setProperty('--ratio',game.width/game.height);
  canvas.setAttribute('aria-label',game.width+' 列 '+game.height+' 行棋盘');
  view='game';sparks=[];trail=null;last=performance.now();
  lastScene=-Infinity;
  $('bonus').textContent='';document.activeElement?.blur();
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
    b.name+'<span>'+b.width+'×'+b.height+'</span></button>').join('')+'</div>';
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
        const run=new LakeGame(()=>{},slots[n].save);
        if(run.size===n)savedBoard=run.board;
      }catch{/* Invalid saves are handled on launch. */}
    }
    button.classList.toggle('hasSave',Boolean(savedBoard));
    const colors=['#55ddd4','#ffd44e','#ec85fa'];
    for(let x=0;x<width;x++)for(let y=0;y<height;y++){
      const depth=[3,3,1,2,0,1,3,4,1,0,2,4][x];
      const fill=y>=height-depth||((x===Math.floor(width/2)-1||x===Math.floor(width/2))&&y===4)||(x===Math.floor(width/2)&&y===5);
      const color=savedBoard?tints[savedBoard[y][x]-1]?.[2]:fill?colors[n]:null;
      rect(c,x*4,y*4,3,3,color||'#493658');
    }
  });
  if(page==='records'){
    $('record').innerHTML=summary(stats)+'<div>已完成 '+stats.games+' 局</div>';
  }else{
    $('launch').innerHTML='<button class="gold" id="go" data-do="go"><i>'+svg('play')+'</i>'+
      (save?'继续游戏':'开始游戏')+'</button>'+(save?btn('new','重新开始'):'');
  }
}
function speedPicker(){
  return '<div class="speedLabel">下落速度 <span id="rate" aria-live="polite"></span></div>'+
    '<div id="speeds" role="group" aria-label="下落速度">'+RATES.map((v,i)=>
      '<button data-gear="'+(i+1)+'" aria-label="'+(i+1)+'档，'+v+' 倍速">'+(i+1)+'</button>').join('')+'</div>';
}
function showSpeed(){
  const gear=settings.gear;
  $('rate').textContent=['悠闲','原速','轻快','快速','极速'][gear-1]+' · '+RATES[gear-1]+'×';
  $('speeds').querySelectorAll('button').forEach(b=>{
    const active=+b.dataset.gear===gear;
    b.classList.toggle('gold',active);
    b.setAttribute('aria-pressed',String(active));
  });
}
function setSpeed(gear){
  settings.gear=gear;
  write('settings',JSON.stringify(settings));
  showSpeed();
  $('speeds').children[gear-1].focus();
  sound('open');
}
function sheet(id){
  const old=page;
  if(id==='settings'||id==='help'||id==='records'||id==='setup')back=old==='pause'?'pause':'';
  if(id==='confirm')previousScreen=old;
  if(playing())remember();
  cancelInputs();page=id;
  let html='';
  switch(id){
    case 'setup':
      html=title('选择棋盘')+sizePicker()+speedPicker()+
        '<div id="launch"></div>'+btn('back','返回');break;
    case 'pause':
      html=title('已暂停','pause')+speedPicker()+btn('resume','继续游戏',true)+btn('new','重新开始')+
        btn('settings','游戏设置')+btn('help','玩法说明')+btn('home','保存并退出');break;
    case 'confirm':
      html=title('重新开始？')+'<p>仅覆盖'+BOARDS[choice].name+'棋盘的本局进度。最高纪录和其他棋盘的进度会保留。</p>'+btn('yes','开始新的一局',true)+btn('cancel','取消');break;
    case 'end':
      html=title(newRecord?'新纪录！':'本局结束',newRecord?'cup':'star')+summary(game)+
        btn('yes','再来一局',true)+btn('home','返回主菜单');break;
    case 'settings':
      html=title('游戏设置','gear')+speedPicker();
      for(const [name,label] of Object.entries({music:'背景音乐',fx:'游戏音效',ghost:'落点提示',motion:'动态效果'}))
        html+=btn(name,label+'<span>'+(settings[name]?'开启':'关闭')+'</span>').replace('class=""','class="row" aria-pressed="'+settings[name]+'"');
      if(settings.muted)html+=btn('unmute','解除静音');
      html+=btn('back','返回',true);break;
    case 'records':
      html=title('最高纪录','cup')+sizePicker()+'<div id="record"></div>'+
        '<p>各棋盘分别记录最高分、最多消行和最高等级。所有速度档位共用该棋盘的纪录。</p>'+btn('back','返回',true);break;
    case 'help':
      html=title('玩法说明','help')+
        '<p>把一行填满即可消除，不限颜色。每消 10 行加速一级，最高 10 级。顶端放不下新方块时结束。</p>'+
        '<p>★ 消满 4 行后，点星星或按 X，把当前方块缩成一格。只能存一颗。</p>'+
        '<p>点棋盘旋转，左右滑移动，慢慢下拖加速，快速下滑直落。</p>'+
        '<p>← → 移动　↑ / Z 正反转<br>↓ 加速　空格 直落　P 暂停<br>R 重开　M 静音　F 全屏</p>'+btn('back','知道了',true);break;
  }
  $('sheet').innerHTML=html;
  if(id==='records'||id==='setup')showSize(choice);
  if($('speeds'))showSpeed();
  if(!modal.open)modal.showModal();
  $('sheet').scrollTop=0;
  const focus={setup:'#go',confirm:'[data-do=cancel]',pause:'[data-do=resume]',records:'[data-size][aria-pressed=true]',settings:'[data-gear][aria-pressed=true]'};
  $('sheet').querySelector(focus[id]||'button').focus({preventScroll:true});
}
function backOut(){
  if(page==='pause')closeSheet();
  else if(page==='end')home();
  else if(page==='confirm'&&previousScreen)sheet(previousScreen);
  else if(back==='pause')sheet('pause');
  else closeSheet();
}
modal.addEventListener('cancel',e=>{e.preventDefault();backOut()});
function doAction(action){
  unlock();
  if(action!=='mute'&&action!=='start'&&action!=='yes')sound('open');
  switch(action){
    case 'start':
      choice=settings.size;
      if(slots[choice].save)start(false);else sheet('setup');
      break;
    case 'setup':case 'records':choice=settings.size;sheet(action);break;
    case 'go':start(false);break;
    case 'yes':start(true);break;
    case 'resume':closeSheet();break;
    case 'new':sheet('confirm');break;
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
      write('settings',JSON.stringify(settings));break;
    case 'music':case 'fx':case 'ghost':case 'motion':
      if(action==='motion'){sparks=[];trail=null}
      settings[action]=!settings[action];
      if(['fx','music'].includes(action)&&settings[action])settings.muted=false;
      write('settings',JSON.stringify(settings));dirty=true;lastScene=-Infinity;
      const returnTo=back;sheet('settings');back=returnTo;
      modal.querySelector('[data-do='+action+']').focus();syncUI();break;
  }
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b)return;
  if(b.hasAttribute('data-size')){showSize(+b.dataset.size);b.focus();sound('open')}
  else if(b.dataset.gear)setSpeed(+b.dataset.gear);
  else if(b.dataset.do)doAction(b.dataset.do);
  else if(b.dataset.act==='star'||(b.dataset.act&&e.detail===0))action(b.dataset.act);
  if(!modal.open&&e.detail>0)b.blur();
});
function action(kind){
  if(!playing())return;
  if(!game.act(kind)&&kind==='star'&&!game.busy)
    message(game.energy<4?'再消 '+(4-game.energy)+' 行充能':'已经是单格');
}
const keymap={ArrowLeft:'left',ArrowRight:'right',ArrowDown:'soft',ArrowUp:'cw',KeyZ:'ccw',Space:'drop',KeyX:'star'};
function press(kind,source){
  action(kind);
  if(['left','right','soft'].includes(kind))repeat={kind,source,next:performance.now()+(kind==='soft'?58:165)};
}
document.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.repeat&&['Space','Enter','ArrowDown','ArrowUp','ArrowRight','ArrowLeft'].includes(e.code))e.preventDefault();
  if(e.repeat)return;
  unlock();
  const k=e.code;
  if(modal.open){
    if($('speeds') && /^[1-5]$/.test(e.key)){
      e.preventDefault();setSpeed(+e.key);
      if(page==='setup')$('go').focus();
      if(page==='pause')modal.querySelector('[data-do=resume]').focus();
      return;
    }
    if((k==='ArrowLeft'||k==='ArrowRight')&&e.target.matches('[data-size],[data-gear]')){
      e.preventDefault();
      const group=[...e.target.parentElement.children];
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
  gesture={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),dx:0,dy:0};
});
$('board').addEventListener('pointermove',e=>{
  if(!gesture||e.pointerId!==gesture.id||!playing())return;
  const step=$('board').clientWidth/game.width;
  const dx=Math.round((e.clientX-gesture.x)/step);
  while(gesture&&dx!==gesture.dx){
    const dir=Math.sign(dx-gesture.dx);gesture.dx+=dir;action(dir>0?'right':'left');
  }
  if(performance.now()-gesture.t>150){
    const dy=Math.floor((e.clientY-gesture.y)/step);
    while(gesture&&dy>gesture.dy){gesture.dy++;action('soft')}
  }
});
$('board').addEventListener('pointerup',e=>{
  if(!gesture||gesture.id!==e.pointerId)return;
  const {x,y,t,dx,dy}=gesture;gesture=null;
  const travel=e.clientY-y,span=e.clientX-x,ms=performance.now()-t;
  if(travel>Math.max(34,$('board').clientWidth*.14)&&travel>Math.abs(span)&&ms<310&&travel/ms>.36)action('drop');
  else if(Math.abs(span)<14&&Math.abs(travel)<14&&!dx&&!dy&&ms<420)action('cw');
});
$('board').addEventListener('pointercancel',()=>gesture=null);
function leave(){
  cancelInputs();
  if(playing())sheet('pause');
  remember();
}
window.addEventListener('blur',leave);
window.addEventListener('pagehide',leave);
document.addEventListener('visibilitychange',()=>{if(document.hidden)leave()});
document.addEventListener('fullscreenchange',syncUI);
window.addEventListener('resize',()=>{lastScene=-Infinity;dirty=true});
function loop(now){
  const dt=Math.min(80,Math.max(0,now-last));last=now;
  if(now-lastScene>70&&(settings.motion||lastScene===-Infinity)){
    scenery(settings.motion?now:0);if(view==='home')friends(settings.motion?now:300);lastScene=now;
  }
  music(view==='game'&&!modal.open);
  if(playing()){
    if(repeat&&now>=repeat.next){action(repeat.kind);if(repeat)repeat.next=now+(repeat.kind==='soft'?39:69)}
    const y=game.p.y;
    game.tick(dt,settings.gear);
    if(y!==game.p.y||game.busy||sparks.length||trail)dirty=true;
  }
  if(dirty&&view==='game'){
    paintBoard(game,dt,settings.motion);dirty=false;
  }
  requestAnimationFrame(loop);
}
decorate();syncUI();friends(300);
logo();
if(offlineStorage)toast('存储不可用，离开页面后进度可能丢失');
requestAnimationFrame(loop);
