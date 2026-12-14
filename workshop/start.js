function idleStudio(){}
// Use the same initial delay and repeat cadence as the small challenge boards.
let heldPad=null;
const moveButton=e=>e.target.closest('.actions :is([data-do=left],[data-do=right],[data-do=soft])');
function releasePad(){
  heldPad?.button.classList.remove('pushed');
  heldPad=null;
}
function scheduleFrame(){
  if(!heldPad)return;
  const {button,action,piece}=heldPad;
  if(!run||modal.open||run.game.busy||!button.isConnected||run.game.p!==piece)return releasePad();
  const now=performance.now();
  if(now<heldPad.next)return;
  heldPad.next=now+(action==='soft'?39:69);
  inputRun(action);
  heldPad.piece=run.game.p;
}
panel.addEventListener('pointerdown',e=>{
  const button=moveButton(e);
  if(!button||e.button!==0||heldPad||gesture||!run||run.game.busy)return;
  e.preventDefault();button.setPointerCapture(e.pointerId);
  button.classList.add('pushed');unlock();
  const action=button.dataset.do;
  inputRun(action);
  heldPad={button,action,piece:run.game.p,id:e.pointerId,next:performance.now()+(action==='soft'?58:165)};
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])panel.addEventListener(type,e=>{
  if(e.pointerId===heldPad?.id)releasePad();
});
// Keyboard and assistive clicks have no pointerdown and still use handleButton.
panel.addEventListener('click',e=>{
  if(e.detail&&moveButton(e)){e.stopPropagation();e.target.closest('button').blur()}
});
function soundChanged(){saveSettings()}
function enter(){
  syncLibrary(true);
  decorate(root);gesture=null;sparks=[];trail=null;cursor=null;lastLight=-Infinity;
  chapterBackground(1,$('chapterSky'));
  selectRoom('edit');
  body.focus({preventScroll:true});
}
body.tabIndex=-1;
// Removing the active editor control can leave the document body focused.
// Receive those keys too, without handling a composed event twice.
document.addEventListener('keydown',e=>{
  if(view==='studio'&&!e.composedPath().includes(root))workshopKeys(e);
});
root.addEventListener('keydown',e=>{
  if(modal.open&&e.target.id==='workName'&&e.key==='Enter'&&!e.isComposing){
    e.preventDefault();
    if(nameMode==='save'&&activeWork())modal.querySelector('[data-do=commitName]').focus();
    else saveName();
  }
});
window.addEventListener('resize',()=>{
  if(view!=='studio')return;
  cancelDrag();releasePad();
  if(stroke)finishStroke();
  gesture=cursor=null;
  chapterBackground(1,$('chapterSky'));
  if(!run&&room==='edit')showBoard(draft,true);
});
window.addEventListener('storage',()=>{
  if(view==='studio'&&room==='shelf'&&!run&&!modal.open&&syncLibrary())refresh();
});
function unfocused(){
  if(view==='studio'){releasePad();cancelDrag();finishStroke();pauseRun()}
}
window.addEventListener('blur',unfocused);
document.addEventListener('visibilitychange',()=>{if(document.hidden)unfocused()});
window.addEventListener('pagehide',unfocused);
