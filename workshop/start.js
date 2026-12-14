function idleStudio(){}
function scheduleFrame(){} // The main loop schedules the next frame.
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
  if(stroke)finishStroke();
  gesture=cursor=null;
  chapterBackground(1,$('chapterSky'));
  if(!run&&room==='edit')showBoard(draft,true);
});
window.addEventListener('storage',()=>{
  if(view==='studio'&&room==='shelf'&&!run&&!modal.open&&syncLibrary())refresh();
});
function unfocused(){
  if(view==='studio'){finishStroke();pauseRun()}
}
window.addEventListener('blur',unfocused);
document.addEventListener('visibilitychange',()=>{if(document.hidden)unfocused()});
window.addEventListener('pagehide',unfocused);
