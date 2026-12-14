function handleButton(b){
  const d=b.dataset,act=d.do;
  if(act==='sound'){
    settings.muted=!settings.muted;applyVolume();soundButton();saveStudio();
    sound('open');return;
  }
  if(act==='close'){closeModal();return}
  if(act==='about'){if(run)pauseRun();else about();return}
  if(run){runButton(act);return}
  if(stroke)return;
  if(d.room)selectRoom(d.room);
  else if('brush' in d){brush=+d.brush;refresh()}
  else if('cut' in d)edit(()=>draft.queue.splice(+d.cut,1));
  else if('add' in d&&draft.queue.length<8)edit(()=>draft.queue.push(isNaN(+d.add)?d.add:+d.add));
  else switch(act){
    case 'presets':presets();break;
    case 'sample':case 'blank':
      closeModal();cursor=null;
      loadDraft(act==='sample'?folio[+d.index].draft:blankDraft(+d.size));break;
    case 'clear':edit(()=>draft.layout=[]);break;
    case 'undo':case 'redo':historyStep(act==='undo');return;
    case 'more':case 'less':edit(()=>draft.goal[1]+=act==='more'?1:-1);break;
    case 'test':startRun('edit',draft);return;
    case 'edit':case 'daily':selectRoom(act);break;
    default:roomButton(b);break;
  }
  sound('open');
}
panel.addEventListener('change',e=>{
  if(e.target.id!=='rule'||stroke)return;
  const kind=e.target.value;
  edit(()=>draft.goal=[kind,kind==='remain'?0:kind==='chain'?2:1]);
});
root.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b||b.disabled)return;
  unlock();handleButton(b);
  if(e.detail>0)b.blur();
});
root.addEventListener('pointerdown',unlock,{passive:true});
root.addEventListener('keydown',e=>{
  if(modal.open)return;
  if(appKeys(e)){e.preventDefault();return}
  if(e.target.matches('textarea,select,input'))return;
  unlock();
  if(run){
    if(e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.target.closest('button')&&['Space','Enter'].includes(e.code))return;
    if(runKey(e))e.preventDefault();
  }else if(room==='edit'&&!stroke&&editorKeys(e))e.preventDefault();
});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{
  if(run){beginSwipe(e);return}
  if(stroke||room!=='edit'||![0,2].includes(e.button))return;
  const start=tileAt(e);
  if(start.y<3){notifyPlayer('顶部三行留给新方块');return}
  e.preventDefault();canvas.setPointerCapture(e.pointerId);
  cursor=null;stroke={id:e.pointerId,before:snapshotDraft(),tile:e.button===2?0:brush};
  sketch(start);
});
canvas.addEventListener('pointermove',e=>{
  if(run){sampleSwipe(e);return}
  if(stroke?.id===e.pointerId)sketch(tileAt(e));
});
canvas.addEventListener('pointerup',e=>{
  if(run){sampleSwipe(e);return}
  if(stroke?.id===e.pointerId){sketch(tileAt(e));finishStroke()}
});
for(const evt of ['pointercancel','lostpointercapture'])canvas.addEventListener(evt,e=>{
  if(gesture?.id===e.pointerId)gesture=null;
  if(stroke?.id===e.pointerId)finishStroke();
});
