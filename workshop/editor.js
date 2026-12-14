function snapshotDraft(){
  return {draft:draftOf(draft),proof:progress.proof,active:progress.active||0};
}
function editDone(before,replacing=false){
  if(same(before.draft,draft)&&before.active===(progress.active||0)&&before.proof===progress.proof)return;
  past.push(before);
  if(past.length>60)past.shift();
  future.length=0;
  if(!replacing)progress.proof='';
  saveStudio();refresh();
}
function loadDraft(d,proof='',active=0){
  const before=snapshotDraft();
  cursor=null;draft=draftOf(d);progress.proof=proof;progress.active=active;
  editDone(before,true);
  selectRoom('edit');
}
function edit(fn){
  const before=snapshotDraft();
  fn();editDone(before);
}
function historyStep(back){
  const from=back?past:future,to=back?future:past;
  if(!from.length||stroke)return;
  to.push(snapshotDraft());
  const next=from.pop();
  draft=next.draft;progress.proof=next.proof;
  progress.active=next.active;cursor=null;
  saveStudio();refresh();sound('rewind');
}
function presets(){
  const buttons=[0,1,4,13].map(i=>{
    const {name,draft}=folio[i];
    return button('sample',name+'<span>'+BOARDS[draft.size].width+' 列 · '+draft.queue.length+' 步</span>',
      'preset','data-index="'+i+'"');
  }).join('');
  showModal('选择模板','<p>套用后替换当前草稿，可以撤销。</p>'+buttons+
    '<div class="pair">'+button('blank','空白 8 列','','data-size="0"')+button('blank','空白 12 列','','data-size="1"')+'</div>'+
    button('close','返回'));
}
function renderEditor(){
  $('caption').textContent=editCaption();
  showBoard(draft,true);
  const [kind,n]=draft.goal;
  const swatches=['琥珀','湖蓝','靛蓝','紫藤','珊瑚','星格','新绿','晶石','橡皮'];
  const colors=swatches.map((name,i)=>{
    const tile=(i+1)%9;
    const swatch=tile?'<canvas data-tile="'+tile+'" width="32" height="32"></canvas>':cue('erase');
    return chip('data-brush="'+tile+'"'+pressed(tile===brush),swatch,'swatch',name);
  }).join('');
  const options=targets.map(k=>'<option value="'+k+'" '+(k===kind?'selected':'')+'>'+labels[k]+'</option>').join('');
  const add=pieceSet.map(p=>chip('data-add="'+p+'"'+disabled(draft.queue.length>=8),pieceCanvas(p)+
    (isPower(p)?'<span>'+powerNames[p]+'</span>':''),'piece','添加'+pieceName(p))).join('');
  const issue=draftIssue(draft);
  panel.innerHTML='<div class="frame paint">'+
    title('pencil','画棋盘',button('presets','<span>新建 / </span>模板','slim'))+
    '<div id="palette">'+colors+'</div>'+
    '<div class="history">'+button('undo',cue('rewind')+'撤销','',disabled(!past.length))+
      button('redo',cue('rewind')+'重做','',disabled(!future.length))+button('clear','清空')+'</div></div>'+
    '<div class="frame plan">'+title('tiles','排队列','<span>点按移除，拖动换序 · '+draft.queue.length+'/8</span>')+
    pieceRow(draft.queue,true)+'<div id="supply">'+add+'</div>'+
    '<div class="goalRow"><label for="rule">'+cue('flag')+'目标</label><select id="rule">'+options+'</select>'+
    (kind==='remain'?'':'<div class="stepper">'+button('less','−','',disabled(n<=1)+' aria-label="减少目标"')+
      '<b>'+n+({gems:' 颗',lines:' 行',chain:' 轮'})[kind]+'</b>'+button('more','+','',disabled(n>=99)+' aria-label="增加目标"')+'</div>')+'</div>'+
    '<div class="footRow"><span role="status" class="'+(issue?'warning':'')+'">'+(issue|| validationLabel())+'</span>'+
      button('test',cue('play')+(progress.proof?'再玩一次':'试玩验证'),'gold',disabled(issue))+'</div></div>';
}
function tileAt(event){
  const r=canvas.getBoundingClientRect(),{width,height}=BOARDS[draft.size];
  return {x:Math.floor((event.clientX-r.x)/r.width*width),y:Math.floor((event.clientY-r.y)/r.height*height)};
}
function sketch(point){
  const {x,y}=point,prev=stroke.last||point,dx=x-prev.x,dy=y-prev.y;
  const steps=Math.max(1,Math.abs(dx),Math.abs(dy));
  for(let i=1;i<=steps;i++){
    const a=Math.round(prev.x+i*dx/steps),b=Math.round(prev.y+i*dy/steps);
    paintTile(draft,a,b,stroke.tile);
  }
  stroke.last=point;showBoard(draft,true);
}
function finishStroke(){
  if(!stroke)return;
  const {before}=stroke;stroke=null;editDone(before);
}
function editorKeys(e){
  const {width,height}=BOARDS[draft.size];
  if((e.metaKey||e.ctrlKey)&&e.code==='KeyZ'){historyStep(!e.shiftKey);return true}
  if(e.metaKey||e.ctrlKey||e.altKey||e.target.matches('select,textarea,input'))return false;
  if(/^[0-8]$/.test(e.key)){brush=+e.key;refresh();return true}
  if(e.target!==canvas)return false;
  cursor??={x:Math.floor((width-1)/2),y:height-1};
  const {x,y}=cursor;
  if(e.code==='ArrowUp')cursor.y=Math.max(3,y-1);
  else if(e.code==='ArrowDown')cursor.y=Math.min(height-1,y+1);
  else if(e.code==='ArrowLeft')cursor.x=Math.max(0,x-1);
  else if(e.code==='ArrowRight')cursor.x=Math.min(width-1,x+1);
  else if(['Space','Enter','Backspace','Delete'].includes(e.code))
    edit(()=>paintTile(draft,x,y,['Backspace','Delete'].includes(e.code)?0:brush));
  else return false;
  showBoard(draft,true);
  return true;
}
