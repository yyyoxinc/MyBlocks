// Playtesting, incoming puzzles and daily levels share the same V1.82 physics.
let run=null,gesture=null,lastTick=0,lastLight=-Infinity;
const exitNames={edit:'回到工坊',guest:'返回收题',daily:'返回日历'};
function startRun(origin,d,source=null){
  const issue=draftIssue(d);
  if(issue){notifyPlayer(issue);return}
  closeModal();
  gesture=null;cursor=null;
  const stage=workshopStage(d);
  run={origin,stage,source,draft:draftOf(d),game:new ChallengeGame(stage,runEvent),replay:null};
  sound('start');beat=0;lastTick=performance.now();
  refresh();window.scrollTo(0,0);
}
function replaySolution(){
  const {source,draft,game}=run;
  const actions=source.actions||checkedSolution(draft,source.moves);
  run.replay={actions:actions.flat(),previous:game,wait:480};
  run.game=new ChallengeGame(run.stage,runEvent);
  gesture=null;closeModal();renderRun();lastTick=performance.now();
}
function resumeRun(){
  if(run.replay){
    run.game=run.replay.previous;
    run.replay=null;renderRun();
  }
  closeModal();lastTick=performance.now();
  if(run.game.over)showResult();
}
function pauseRun(){
  if(!run||modal.open||run.game.over)return;
  gesture=null;
  const replay=run.replay;
  showModal(replay?'演示暂停':'暂停',button('resume','继续','gold')+
    (replay?button('stop','结束演示'):button('restart','重新开始')+
    (run.source?button('replay','观看解法'):' '))+
    button('exit',exitNames[run.origin]));
}
function runButton(action){
  if(['left','right','cw','soft','drop','center'].includes(action)){inputRun(action);return}
  switch(action){
    case 'pause':pauseRun();break;
    case 'resume':closeModal();lastTick=performance.now();break;
    case 'undo':
      if(run.game.canUndo&&!run.replay){
        closeModal();run.game.undo();sound('rewind');gesture=null;
      }
      break;
    case 'restart':startRun(run.origin,run.draft,run.source);break;
    case 'replay':replaySolution();break;
    case 'stop':resumeRun();break;
    case 'exit':case 'takeCode':case 'closet':{
      const was=room;
      gesture=null;closeModal();run=null;beat=0;
      if(action==='takeCode')tab='out';
      selectRoom(action==='takeCode'?'share':action==='closet'?'closet':was);
      break;
    }
  }
}
function renderRun(){
  const {game:g,draft:d,source,origin,replay}=run;
  resizeBoard(d.size);
  canvas.tabIndex=0;canvas.setAttribute('aria-label','解题棋盘');
  $('caption').textContent=replay?'解法演示':origin==='daily'?source.stamp:origin==='guest'?'题号 '+source.stamp:'验证草稿';
  const key=d.goal[0],n=g.value(key);
  const played=g.turn-(g.busy&&!g.over?1:0);
  const value=key==='remain'?'余 '+n+' 格':Math.min(n,d.goal[1])+' / '+d.goal[1];
  const label=replay?'正在演示':origin==='daily'?source.name:origin==='guest'?'分享题':'试玩验证';
  panel.innerHTML='<div class="frame playInfo">'+title('flag',label)+
    '<div class="runGoal">'+shortGoal(d)+'<b>'+value+'</b></div>'+
    '<div class="playCount">步数 '+g.turn+' / '+d.queue.length+'</div>'+
    pieceRow(d.queue.slice(played))+
    '<div class="tools">'+(replay?button('stop','结束演示'):
      button('undo',cue('rewind')+'撤销','',disabled(!g.canUndo))+
      button('center','归位','',disabled(g.busy)))+
      button('restart','重来')+
      (!replay&&source?button('replay','观看解法'):'')+button('exit',exitNames[origin])+
    '</div></div>'+
    '<div class="frame pad"><div class="keyText">← → 移动　↑ 旋转　空格 直落<br>U 撤销　C 归位　P 暂停</div>'+
      '<div class="actions">'+['left','right','cw','soft','drop'].map((a,i)=>
        button(a,cue(['left','right','turn','down','drop'][i]),i===4?'gold':'',
          'aria-label="'+['左移','右移','旋转','下移','直落'][i]+'"'+disabled(replay))).join('')+'</div></div>';
  paintIcons();paintBoard(g,0,settings.motion);
}
function saveSuccess(){
  const {game:g,origin,source,draft}=run;
  if(origin==='edit'){
    progress.proof=makeCode(draft,g.moves);
    progress.craft=true;
  }else if(origin==='guest')progress.guest=true;
  else if(!progress.days.includes(source.stamp)){
    progress.days.push(source.stamp);progress.days.sort();progress.days=progress.days.slice(-366);
  }
  saveStudio();
}
function showResult(){
  const {game:g,origin,replay,source}=run;
  if(replay){
    showModal('演示结束','<p>这是一条可行走法。演示不会点亮星星或解锁外观。</p>'+
      button('stop','回到原局','gold')+button('restart','自己试试'));
    return;
  }
  if(g.outcome!=='won'){
    const detail=g.remaining?'顶部放不下新方块了。':'方块用完了，目标还没达成。';
    showModal('再试一次','<p>'+detail+'</p>'+button('undo','撤销上一步','gold')+
      button('restart','重新开始')+(source?button('replay','观看解法'):'')+button('exit',exitNames[origin]));
    return;
  }
  const detail=origin==='edit'?'已生成分享码，解锁「薄荷晴空」。':origin==='guest'?
    '这道题解开了，解锁「樱桃汽水」。':source.stamp+' 的星星已点亮。';
  showModal(origin==='edit'?'验证成功':'挑战成功','<div class="prize">'+cue('star')+'</div>'+
    '<p>'+g.turn+' 步完成。'+detail+'</p>'+
    (origin==='edit'?button('takeCode','拿分享码','gold'):'')+
    button('exit',exitNames[origin],origin==='edit'?'':'gold')+button('closet','查看收藏'));
}
function runEvent(name,data){
  const g=run.game;
  if(name==='end'){
    gesture=null;
    if(g.outcome==='won'&&!run.replay)saveSuccess();
    sound(g.outcome==='won'?'victory':'miss',1);
    renderRun();showResult();return;
  }
  if(name==='strike'){gesture=null;sound(data)}
  else if(name==='clear')sound('clear',g.combo-1);
  else if(name==='save'||name==='flash')renderRun();
  else sound(name);
}
function inputRun(action){
  if(!run||modal.open||run.replay||run.game.busy)return;
  run.game.act(action);
}
function runKey(e){
  const k=e.code;
  if(['KeyP','Escape'].includes(k)){pauseRun();return true}
  if(run.replay)return false;
  if(k==='KeyU'){if(!e.repeat)runButton('undo');return true}
  const a={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'cw',ArrowDown:'soft',KeyZ:'ccw',Space:'drop',KeyC:'center'}[k];
  if(!a)return false;
  if(!e.repeat||['left','right','soft'].includes(a))inputRun(a);
  return true;
}
function beginSwipe(e){
  if(gesture||run.replay||run.game.busy||e.button!==0)return;
  canvas.setPointerCapture(e.pointerId);
  const cols=run.game.width;
  gesture=new BoardSwipe(e.clientX,e.clientY,e.timeStamp,canvas.getBoundingClientRect().width/cols,1,cols);
  gesture.id=e.pointerId;
}
function sampleSwipe(e){
  if(gesture?.id!==e.pointerId)return;
  const end=e.type==='pointerup',actions=gesture.sample(e.clientX,e.clientY,e.timeStamp,end);
  if(end)gesture=null;
  for(const act of actions)inputRun(act);
}
function frame(now){
  const dt=Math.min(90,Math.max(0,now-lastTick));lastTick=now;
  if(now-lastLight>100||lastLight===-Infinity){
    if(settings.motion||lastLight===-Infinity){
      friends(settings.motion?now:0);lakeLights(settings.motion?now:0);
    }
    checkDate();lastLight=now;
  }
  if(run&&!modal.open){
    const {game:g,replay}=run;
    if(replay&&!g.busy&&replay.actions.length&&(replay.wait-=dt)<=0){
      const next=replay.actions.shift();
      replay.wait=next==='drop'?590:205;
      g.act(next);
    }
    g.tick(dt);paintBoard(g,dt,settings.motion);
  }
  music(run&&!modal.open?2:0);
  requestAnimationFrame(frame);
}
modal.addEventListener('cancel',e=>{
  e.preventDefault();
  if(!run||!run.game.over)closeModal();
  else if(run.replay)resumeRun();
  else runButton('exit');
});
window.addEventListener('blur',()=>{finishStroke();pauseRun()});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){finishStroke();pauseRun()}
  else checkDate();
});
window.addEventListener('pagehide',finishStroke);
document.fonts.ready.then(()=>{if(!run&&room==='edit')showBoard(draft,true)});
if(!unlockedSkin(progress.skin))progress.skin=0;
decorate();soundButton();refresh();saveStudio();
requestAnimationFrame(frame);
