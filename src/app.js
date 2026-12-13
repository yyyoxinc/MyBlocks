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
const stats={score:0,lines:0,level:1,games:0,...readObject('stats')};
for(const k of Object.keys(stats))if(!Number.isSafeInteger(stats[k])||stats[k]<0)stats[k]=0;
let save=load('save'), game=null, view='home', page='',back='',previousScreen='',newRecord=false;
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
    save=game.snapshot();write('save',save);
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
  if(name==='flash'&&fx)for(const row of data)for(let i=0;i<W;i++)burst(i*16+8,row*16+8,['#fff8ce','#ffd050','#ff9490'],7);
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
    newRecord=game.score>stats.score;
    stats.score=Math.max(stats.score,game.score);stats.lines=Math.max(stats.lines,game.lines);
    stats.level=Math.max(stats.level,game.level);stats.games++;
    write('stats',JSON.stringify(stats));save=null;write('save',null);
    sheet('end');
  }
  update();
}
function syncUI(){
  $('mute').firstElementChild.innerHTML=svg(settings.muted?'silent':'sound');
  $('mute').setAttribute('aria-pressed',String(settings.muted));
  $('full').hidden=!document.fullscreenEnabled;
  $('full').firstElementChild.innerHTML=svg(document.fullscreenElement?'shrink':'full');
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
  if(!fresh&&save){
    try{game=new LakeGame(event,save)}catch{game=new LakeGame(event);toast('旧存档无法读取，已开启新的一局')}
  }else game=new LakeGame(event);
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
function sheet(id){
  const old=page;
  if(id==='settings'||id==='help'||id==='records')back=old==='pause'?'pause':'';
  if(id==='confirm')previousScreen=old;
  if(playing())remember();
  cancelInputs();page=id;
  let html='';
  switch(id){
    case 'pause':
      html=title('已暂停','pause')+btn('resume','继续游戏',true)+btn('new','重新开始')+
        btn('settings','游戏设置')+btn('help','玩法说明')+btn('home','保存并退出');break;
    case 'confirm':
      html=title('重新开始？')+'<p>本局进度会被覆盖，已完成的最高纪录将保留。</p>'+btn('yes','开始新的一局',true)+btn('cancel','取消');break;
    case 'end':
      html=title(newRecord?'新纪录！':'本局结束',newRecord?'cup':'star')+summary(game)+
        btn('yes','再来一局',true)+btn('home','返回主菜单');break;
    case 'settings':
      html=title('游戏设置','gear');
      for(const [name,label] of Object.entries({music:'背景音乐',fx:'游戏音效',ghost:'落点提示',motion:'动态效果'}))
        html+=btn(name,label+'<span>'+(settings[name]?'开启':'关闭')+'</span>').replace('class=""','class="row" aria-pressed="'+settings[name]+'"');
      if(settings.muted)html+=btn('unmute','解除静音');
      html+=btn('back','返回',true);break;
    case 'records':
      html=title('最高纪录','cup')+summary(stats)+'<div>已完成 '+stats.games+' 局</div><p>分别记录最高得分、最多消行和最高等级。仅保存在此浏览器。</p>'+btn('back','返回',true);break;
    case 'help':
      html=title('玩法说明','help')+
        '<p>把一行填满即可消除，不限颜色。每消 10 行加速一级，最高 10 级。顶端放不下新方块时结束。</p>'+
        '<p>★ 消满 4 行后，点星星或按 X，把当前方块缩成一格。只能存一颗。</p>'+
        '<p>点棋盘旋转，左右滑移动，慢慢下拖加速，快速下滑直落。</p>'+
        '<p>← → 移动　↑ / Z 正反转<br>↓ 加速　空格 直落　P 暂停<br>R 重开　M 静音　F 全屏</p>'+btn('back','知道了',true);break;
  }
  $('sheet').innerHTML=html;
  if(!modal.open)modal.showModal();
  $('sheet').scrollTop=0;
  $('sheet').querySelector(id==='confirm'?'[data-do=cancel]':'button').focus({preventScroll:true});
}
function backOut(){
  if(page==='pause')closeSheet();
  else if(page==='end')home();
  else if(page==='confirm')previousScreen==='pause'?sheet('pause'):closeSheet();
  else if(back==='pause')sheet('pause');
  else closeSheet();
}
modal.addEventListener('cancel',e=>{e.preventDefault();backOut()});
function doAction(action){
  unlock();
  if(action!=='mute'&&action!=='start'&&action!=='yes')sound('open');
  switch(action){
    case 'start':start(false);break;
    case 'yes':start(true);break;
    case 'resume':closeSheet();break;
    case 'new':sheet('confirm');break;
    case 'cancel':case 'back':backOut();break;
    case 'home':home();break;
    case 'pause':case 'records':case 'help':case 'settings':sheet(action);break;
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
  if(b.dataset.do)doAction(b.dataset.do);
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
  const step=$('board').clientWidth/W;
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
window.addEventListener('resize',()=>{lastScene=-Infinity});
function loop(now){
  const dt=Math.min(80,Math.max(0,now-last));last=now;
  if(now-lastScene>70&&(settings.motion||lastScene===-Infinity)){
    scenery(settings.motion?now:0);if(view==='home')friends(settings.motion?now:300);lastScene=now;
  }
  music(view==='game'&&!modal.open);
  if(playing()){
    if(repeat&&now>=repeat.next){action(repeat.kind);if(repeat)repeat.next=now+(repeat.kind==='soft'?39:69)}
    const y=game.p.y;
    game.tick(dt);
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
