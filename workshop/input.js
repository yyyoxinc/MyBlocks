function handleButton(b){
  const d=b.dataset,act=d.do;
  if(act==='sound'){
    settings.muted=!settings.muted;applyVolume();soundButton();soundChanged();
    sound('open');return;
  }
  if(act==='close'){closeModal();return}
  if(act==='about'){if(run)pauseRun();else about();return}
  if(act==='swap'||act==='saveAfter'){roomButton(b);return}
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
  if(!b||b.disabled||e.detail>0&&consumeDrag(b))return;
  unlock();handleButton(b);
  if(e.detail>0)b.blur();
});
root.addEventListener('pointerdown',unlock,{passive:true});
function workshopKeys(e){
  if(modal.open||e.isComposing)return;
  if(appKeys(e)){e.preventDefault();return}
  if(e.target.matches('textarea,select,input'))return;
  unlock();
  if(run){
    if(e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.target.closest('button')&&['Space','Enter'].includes(e.code))return;
    if(runKey(e))e.preventDefault();
  }else if(room==='edit'&&!stroke&&editorKeys(e))e.preventDefault();
}
root.addEventListener('keydown',workshopKeys);
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{
  if(run){beginSwipe(e);return}
  if(dragging||stroke||room!=='edit'||![0,2].includes(e.button))return;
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

// Drag an existing chip to insert it elsewhere, or tap to remove it.
let dragging=null,draggedButton=null;
function consumeDrag(b){
  const dragged=draggedButton===b;
  draggedButton=null;
  return dragged;
}
function moveInQueue(from,to){
  if(from===to||to<0||to>=draft.queue.length)return;
  edit(()=>{
    const [piece]=draft.queue.splice(from,1);
    draft.queue.splice(to,0,piece);
  });
}
panel.addEventListener('pointerdown',e=>{
  draggedButton=null;
  if(run||stroke||dragging||room!=='edit'||e.button!==0)return;
  const chip=e.target.closest('[data-cut]');
  if(!chip)return;
  const list=[...panel.querySelectorAll('[data-cut]')];
  const boxes=list.map(el=>el.getBoundingClientRect());
  chip.setPointerCapture(e.pointerId);
  dragging={chip,list,boxes,id:e.pointerId,x:e.clientX,y:e.clientY,from:+chip.dataset.cut,to:null};
});
panel.addEventListener('pointermove',e=>{
  if(!dragging||dragging.id!==e.pointerId)return;
  const {chip,x,y,boxes,list}=dragging;
  if(dragging.to===null&&Math.hypot(e.clientX-x,e.clientY-y)<7)return;
  chip.classList.add('lift');
  const to=boxes.findIndex(b=>e.clientX>=b.left-2&&e.clientX<=b.right+2&&e.clientY>=b.top-10&&e.clientY<=b.bottom+10);
  dragging.to=to;
  list.forEach((el,i)=>el.classList.toggle('target',i===to));
});
function cancelDrag(){
  if(!dragging)return;
  draggedButton=dragging.chip;
  for(const el of dragging.list)el.classList.remove('lift','target');
  dragging=null;
}
function dropChip(e){
  if(!dragging||dragging.id!==e.pointerId)return;
  const {chip,from,to}=dragging;
  cancelDrag();
  if(to===null&&e.type==='pointerup'){draggedButton=null;return}
  if(e.type==='pointerup'&&chip.isConnected&&room==='edit'&&!run)moveInQueue(from,to);
}
for(const evt of ['pointerup','pointercancel','lostpointercapture'])panel.addEventListener(evt,dropChip);
panel.addEventListener('keydown',e=>{
  if(!e.altKey||!['ArrowLeft','ArrowRight'].includes(e.code)||!e.target.matches('[data-cut]'))return;
  e.preventDefault();
  const from=+e.target.dataset.cut,to=from+(e.code==='ArrowLeft'?-1:1);
  moveInQueue(from,to);
  panel.querySelector('[data-cut="'+to+'"]')?.focus();
});
