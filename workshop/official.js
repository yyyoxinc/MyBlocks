// The official workshop lives next to the eight endless slots and the campaign.
const fileKey='workshop',perPage=4;
let progress=openLibrary(readObject(fileKey),folio[0].draft),draft=progress.draft;
let selected=progress.active||progress.works[0]?.id||0;
let zoom=false,lastFile=load(fileKey),otherDraft=null;
// The draft is shared per browser. Keep the local canvas stable while drawing,
// but re-read the named works before writing from a previously idle tab.
function syncLibrary(reopen=false){
  const raw=load(fileKey);
  if(raw===lastFile&&!(reopen&&otherDraft))return false;
  const fresh=openLibrary(readObject(fileKey),folio[0].draft);
  lastFile=raw;
  if(reopen){
    progress=fresh;draft=fresh.draft;otherDraft=null;
    past.length=future.length=0;
  }else{
    otherDraft={draft:fresh.draft,proof:fresh.proof,active:fresh.active};
    const changed=new Set(progress.works.filter(original=>{
      const current=findWork(fresh,original.id);
      return !current||!same(original.draft,current.draft)||original.name!==current.name;
    }).map(item=>item.id));
    for(const state of [...past,...future])if(changed.has(state.active))state.active=0;
    if(changed.has(progress.active)){
      progress.active=0;
      notifyPlayer('原作已在其他页面更改，请另存当前草稿');
    }
    if(same(fresh.draft,draft)&&fresh.proof)progress.proof=fresh.proof;
    progress={...fresh,draft,proof:progress.proof,active:progress.active};
  }
  if(reopen||!selectedWork())selected=progress.active||progress.works[0]?.id||0;
  return true;
}
function staleDialog(){
  if(!syncLibrary())return false;
  closeModal();refresh();notifyPlayer('其他页面已更新作品，请核对后再操作');
  return true;
}
const activeWork=()=>findWork(progress,progress.active);
const selectedWork=()=>findWork(progress,selected);
const sameDraft=item=>item&&same(item.draft,draft);
const sizeText=d=>BOARDS[d.size].width+' × '+BOARDS[d.size].height;
const htmlText=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  .replaceAll('"','&quot;').replaceAll("'",'&#39;');
Object.assign(icons,{
  home:'M7 1h2v1h1v1h1v1h1v1h1v1h1v1h1v2h-2v6H9v-4H7v4H3V9H1V7h1V6h1V5h1V4h1V3h1V2h1z',
  save:'M1 1h12v1h1v1h1v12H1zM4 2v4h7V2h-1v3H8V2zM4 9v5h8V9z'
});
function indicator(){
  body.classList.toggle('temporary',offlineStorage);
  $('foot').textContent=offlineStorage?'存储受限 · 本次修改仅在当前页面保留':
    run?'方块不会自动下落 · 每次直落算一步':
    room==='edit'?'自动保留草稿 · 点「保存」收入我的关卡':'关卡保存在当前设备和浏览器';
}
function saveStudio(saveDraft=true){
  syncLibrary();
  if(!activeWork())progress.active=0;
  progress.draft=draft;
  if(saveDraft)otherDraft=null;
  if(otherDraft&&!findWork(progress,otherDraft.active))otherDraft.active=0;
  lastFile=JSON.stringify(otherDraft?{...progress,...otherDraft}:progress);
  write(fileKey,lastFile);
  indicator();
}
function editCaption(){
  const item=activeWork();
  if(offlineStorage)return sizeText(draft)+'　仅本页';
  if(item)return item.name+(sameDraft(item)?'':' · 已修改');
  return sizeText(draft)+(progress.proof?'　已验证':'　自动草稿');
}
function validationLabel(){
  return progress.proof?'已通过试玩':'可保存未完成的关卡';
}
function about(){
  const paragraphs=room==='edit'?[
    '先选画笔，再点按或拖过棋盘。顶部三行留给新方块。标有感叹号的满行需要擦出空位。点「新建 / 模板」可从空白棋盘开始。换模板、清空和整笔绘制都可以撤销。',
    '下方图标添加方块，点队列移除，拖动换序，也可以用 Alt 加左右方向键换序。最多八枚。连锁目标看一次落子能连续消几轮。选择目标后点「试玩验证」，打通会留下验证标记。试试两枚雷电分别击中左右两侧的晶石。',
    '草稿自动保留。点「保存」把它存成独立作品。键盘可用 Ctrl+S 保存，Ctrl+Z 撤销，数字 1 至 8 选画笔，0 擦除。聚焦棋盘后用方向键移动、空格绘制。'
  ]:[
    '选择关卡看预览。点「打开编辑」将关卡复制到草稿，只有主动保存修改才会更新原件。临时换错了，可以用编辑页的撤销返回。',
    '每个浏览器可保留 48 份作品。未验证的作品也可以存。删除前会确认，最近一次删除可以恢复。'
  ];
  showModal(room==='edit'?'造关说明':'我的关卡',paragraphs.map(line=>'<p>'+line+'</p>').join('')+button('close','知道了','gold'));
}
function selectRoom(next){
  if(stroke)finishStroke();
  room=next;cursor=null;zoom=false;
  if(room==='shelf')syncLibrary();
  if(room==='shelf'&&!selectedWork())selected=activeWork()?.id||progress.works[0]?.id||0;
  refresh();body.scrollTo(0,0);
}
function refresh(){
  cancelDrag();
  body.dataset.room=room;
  body.classList.toggle('playing',!!run);
  body.classList.toggle('zoom',zoom&&!run&&room==='edit');
  body.classList.toggle('onRight',settings.rightBoard);
  $('rooms').hidden=!!run;
  for(const b of $('rooms').querySelectorAll('[data-room]'))b.setAttribute('aria-pressed',String(room===b.dataset.room));
  const save=$('rooms').querySelector('[data-do=save]');
  save.hidden=room!=='edit';
  save.lastChild.textContent=offlineStorage?'暂存':activeWork()&&!sameDraft(activeWork())?'保存修改':'保存';
  $('about').innerHTML=cue(run?'pause':'help');
  $('about').title=run?'暂停':'工坊说明';
  $('about').setAttribute('aria-label',$('about').title);
  $('backHome').hidden=!!run;
  $('swap').title=settings.rightBoard?'棋盘移到左侧 (L)':'棋盘移到右侧 (L)';
  $('swap').setAttribute('aria-label',$('swap').title);
  soundButton();indicator();
  if(run)renderRun();
  else if(room==='shelf')renderShelf();
  else{
    renderEditor();
    const caption=$('caption');
    caption.title=editCaption();
    caption.innerHTML=button('zoom',cue(zoom?'shrink':'full')+(zoom?'完成绘制':'放大绘制'),'')+
      '<span>'+htmlText(editCaption())+'</span>';
  }
  paintIcons();
}
function renderShelf(){
  const item=selectedWork(),list=progress.works;
  const n=list.length,offset=Math.max(0,list.indexOf(item)),page=Math.floor(offset/perPage);
  const pages=Math.max(1,Math.ceil(n/perPage));
  const display=item?.draft||draft;
  showBoard(display);
  $('caption').textContent=item?item.name:'当前草稿';
  const entries=list.slice(page*perPage,page*perPage+perPage).map(file=>
    '<button data-file="'+file.id+'" class="work"'+pressed(file===item)+'>'+
      '<span class="workText"><b>'+htmlText(file.name)+'</b><small>'+BOARDS[file.draft.size].name+' · '+file.draft.queue.length+' 步</small></span>'+
      (file.proof?cue('check'):'')+'</button>').join('');
  const pager='<div class="pager">'+button('older',cue('left'),'',disabled(!page)+' aria-label="上一页"')+
    '<span>'+(page+1)+' / '+pages+'</span>'+button('newer',cue('right'),'',disabled(page+1>=pages)+' aria-label="下一页"')+'</div>';
  const status=item?.proof?'已验证':item?'待验证':'草稿';
  const issue=draftIssue(display);
  const actions=item?
    '<div class="pair">'+button('openFile','打开编辑')+button('playFile',cue('play')+'试玩','gold',disabled(issue))+'</div>'+
    '<div class="pair fileActions">'+button('rename','改名')+button('duplicate','复制')+button('remove','删除','danger')+'</div>':
    '<div class="pair">'+button('edit','继续造关')+button('save','保存草稿','gold')+'</div>';
  panel.innerHTML='<div class="frame catalogue">'+title('book','我的关卡','<span>'+n+'/'+workLimit+'</span>')+
    (n?'<div class="workList">'+entries+'</div>'+(pages>1?pager:'')+
      (n<=2?button('presets','+ 新建关卡','slim'):''):'<p>还没有作品。把草稿存下来，就可以随时回来接着改。</p>')+
    (progress.trash?button('recover',cue('rewind')+'恢复上次删除','slim'):'')+'</div>'+
    '<div class="frame workDetail">'+title('flag',item?htmlText(item.name):'当前草稿','<span>'+status+'</span>')+
    '<p>'+sizeText(display)+' · '+shortGoal(display)+'</p>'+pieceRow(display.queue)+
    (issue?'<p class="warning">'+issue+'</p>':'')+actions+'</div>';
}
let nameMode='';
function askName(which){
  if(syncLibrary()){
    refresh();
    if(which!=='save'){notifyPlayer('作品已更新，请重新选择');return}
  }
  nameMode=which;
  const item=which==='save'?activeWork():selectedWork();
  const label=which==='rename'?'修改名称':which==='duplicate'?'复制关卡':item?'保存修改':'保存关卡';
  const field='<input id="workName" aria-label="关卡名称" maxlength="32" type="text" autocomplete="off" spellcheck="false">';
  const change=which==='save'&&item;
  const actions=change?
    '<div class="pair">'+button('copySave','另存副本')+button('commitName','更新原作','gold')+'</div>':
    button('commitName',which==='rename'?'确定改名':which==='duplicate'?'保存副本':'收入我的关卡','gold');
  showModal(label,field+'<p id="nameNote" role="status">'+
    (change?'更新原作会替换已保存的内容。另存副本可以两份都留。':'最多 16 个字。未通关的作品也能保存。')+
    '</p>'+actions+button('close','取消'),'#workName');
  const el=$('workName');
  el.value=which==='duplicate'?availableName(progress,item.name):item?.name||availableName(progress);
  el.select();
}
function saveName(copy=false){
  if(staleDialog())return;
  const field=$('workName');
  const original=nameMode==='save'?activeWork():selectedWork();
  let name=field.value,item;
  if([...name.trim().normalize('NFC')].length>16){
    $('nameNote').textContent='名称最多 16 个字，请缩短一些。';$('nameNote').className='warning';field.focus();return;
  }
  try{
    if(nameMode==='rename'){
      item=original;
      item.name=uniqueName(progress,name,item.id);
    }else{
      const duplicate=nameMode==='duplicate';
      if(copy&&workName(name)===original.name)name=availableName(progress,original.name);
      const active=progress.active;
      item=saveWork(progress,name,duplicate?original:snapshotDraft(),copy||duplicate?0:original?.id||0);
      if(duplicate)progress.active=active;
    }
  }catch(err){
    $('nameNote').textContent=err.message;$('nameNote').className='warning';
    field.focus();field.select();return;
  }
  closeModal();selected=item.id;saveStudio(nameMode==='save');refresh();sound('hint');
  notifyPlayer(offlineStorage?'关卡仅保存在当前页面':'已保存「'+item.name+'」');
}
function deletePrompt(){
  const file=selectedWork();
  showModal('删除关卡？','<p>将移除「'+htmlText(file.name)+'」。自动草稿会保留。只能恢复最近删除的一份作品。</p>'+
    button('close','保留关卡','gold')+button('removeConfirmed','确认删除','danger'));
}
function changeSide(){
  if(stroke)finishStroke();
  gesture=null;settings.rightBoard=!settings.rightBoard;saveSettings();refresh();
}
function roomButton(b){
  const {file,do:act}=b.dataset;
  const item=selectedWork();
  if(file){selected=+file;refresh();return}
  switch(act){
    case 'zoom':zoom=!zoom;cursor=null;refresh();body.scrollTo(0,0);break;
    case 'home':leaveWorkshop();break;
    case 'swap':changeSide();break;
    case 'saveAfter':runButton('exit');askName('save');break;
    case 'older':case 'newer':{
      const page=Math.floor(progress.works.indexOf(item)/perPage);
      selected=progress.works[(page+(act==='older'?-1:1))*perPage].id;refresh();break;
    }
    case 'save':case 'rename':case 'duplicate':askName(act);break;
    case 'commitName':case 'copySave':saveName(act==='copySave');break;
    case 'openFile':loadDraft(item.draft,item.proof,item.id);break;
    case 'playFile':startRun('shelf',item.draft);break;
    case 'remove':deletePrompt();break;
    case 'removeConfirmed':
      if(staleDialog())break;
      removeWork(progress,selected);selected=progress.works[0]?.id||0;
      closeModal();saveStudio(false);refresh();notifyPlayer('已删除，可恢复');break;
    case 'recover':
      if(staleDialog())break;
      try{selected=restoreWork(progress).id;saveStudio(false);refresh();notifyPlayer('关卡已恢复')}
      catch(err){notifyPlayer(err.message)}
      break;
  }
}
function appKeys(e){
  if(e.key==='Escape'&&zoom&&!run){finishStroke();zoom=false;refresh();return true}
  if(e.key==='Escape'&&!run){
    if(room==='edit'){finishStroke();leaveWorkshop()}else selectRoom('edit');
    return true;
  }
  if((e.ctrlKey||e.metaKey)&&e.code==='KeyS'){
    if(room==='edit'&&!run&&!stroke&&!e.repeat)askName('save');
    return true;
  }
  if(e.metaKey||e.ctrlKey||e.altKey||e.target.matches('textarea,input,select'))return false;
  if(e.code==='KeyL'){if(!e.repeat)changeSide();return true}
  if(e.code==='KeyM'){if(!e.repeat)$('sound').click();return true}
  return false;
}
function saveSuccess(){
  const code=makeCode(run.draft,run.game.moves);
  const played=selected;
  syncLibrary();
  if(run.origin==='edit'){
    progress.proof=code;
    const item=activeWork();
    if(sameDraft(item))item.proof=code;
  }else if(run.origin==='shelf'){
    const item=findWork(progress,played);
    if(!item||!same(item.draft,run.draft))return;
    item.proof=code;
    if(item.id===progress.active&&sameDraft(item))progress.proof=code;
  }
  if(otherDraft&&same(otherDraft.draft,run.draft))otherDraft.proof=code;
  saveStudio(false);
}
function showResult(){
  const {game:g,origin}=run;
  if(g.outcome!=='won'){
    const detail=g.remaining?'顶部放不下新方块了。':'方块用完了，目标还没达成。';
    showModal('再试一次','<p>'+detail+'</p>'+button('undo','撤销上一步','gold')+
      button('restart','重新开始')+button('exit',exitNames[origin]));
    return;
  }
  const kept=run.origin==='edit'?progress.proof:selectedWork()?.proof&&same(selectedWork().draft,run.draft);
  const status=!kept?'原作已变更，本次未写入。':offlineStorage?'本页已记住走法。':'已记住这条通关走法。';
  showModal('验证成功','<div class="prize">'+cue('star')+'</div>'+
    '<p>'+g.turn+' 步完成「'+shortGoal(run.draft)+'」。'+status+'</p>'+
    (origin==='edit'?button('saveAfter','保存关卡','gold'):'')+
    button('exit',exitNames[origin],origin==='edit'?'':'gold')+button('restart','再来一次'));
}
