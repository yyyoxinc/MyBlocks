// The playground never reads or writes a released-game save key.
const labKey='my-blocks.design.lake.v1';
const modal=$('modal'),canvas=$('board'),panel=$('panel'),body=document.body;
const settings={ghost:true,range:true,fx:true,music:true,muted:false,
  motion:!matchMedia('(prefers-reduced-motion: reduce)').matches};
let temporary=false,noteTimer,room='edit',tab='out',incoming=null,paste='',date=dayNumber(),skinTry=0;
let progress=readStudio(),draft=progress.draft,brush=2,stroke=null,cursor=null;
const past=[],future=[];
function same(a,b){return JSON.stringify(a)===JSON.stringify(b)}
const cue=name=>'<i>'+svg(name)+'</i>';
const button=(action,label,style='',extra='')=>'<button data-do="'+action+'" class="'+style+'" '+extra+'>'+label+'</button>';
const chip=(actions,label,style='',title=label)=>'<button '+actions+' class="'+style+'" title="'+title+'" aria-label="'+title+'">'+label+'</button>';
const chipName=['折角','长条','短条','十字','凹形','单格','反向折角'];
const pieceName=p=>isPower(p)?powerNames[p]:chipName[p];
const title=(icon,text,detail='')=>'<div class="heading"><h2>'+cue(icon)+text+'</h2>'+detail+'</div>';
const shortGoal=d=>ruleLabel(d.goal);
const pressed=on=>' aria-pressed="'+on+'"';
const disabled=off=>off?' disabled':'';
const num=n=>String(n).padStart(2,'0');
Object.assign(icons,{
  pencil:'M11 1h2v1h1v1h1v2h-1v1h-1v1h-1V6h-1V5h-1V4H9V3h1V2h1z M8 4h1v1h1v1h1v1h1v1h-1v1h-1v1H9v1H8v1H7v1H6v1H5v1H1v-4h1v-1h1V9h1V8h1V7h1V6h1V5h1z M3 11v2h2v-1H4v-1z',
  letter:'M1 3h14v10H1z M3 5v1h2v1h1v1h1v1h2V8h1V7h1V6h2V5h-3v1H9v1H7V6H6V5z',
  day:'M3 1h2v2h6V1h2v2h2v12H1V3h2z M3 6v7h10V6zM5 8h2v2H5zM9 8h2v2H9z',
  tiles:'M1 1h6v6H1zM9 1h6v6H9zM1 9h6v6H1zM9 9h6v6H9z',
  erase:'M8 2h4v1h1v1h1v1h1v3h-1v1h-1v1h-1v1h-1v1h-1v1h5v2H3v-1H2v-1H1V9h1V8h1V7h1V6h1V5h1V4h1V3h1zM6 7H5v1H4v1H3v3h1v1h3v-1h1v-1h1v-1H8V9H7V8H6z',
  book:'M1 1h12v2h2v12H3v-1H1zM4 3v9H3v1h10v-1h-1V3H4zM6 5h4v1H6zM6 8h4v1H6z'
});
function readStudio(){
  const initial={v:1,draft:draftOf(folio[0].draft),proof:'',craft:false,guest:false,days:[],skin:0};
  let value;
  try{value=localStorage.getItem(labKey)}catch{temporary=true}
  if(!value)return initial;
  try{
    const s=JSON.parse(value);
    if(s?.v!==1)return initial;
    if(checkDraft(s.draft))initial.draft=draftOf(s.draft);
    initial.craft=s.craft===true;initial.guest=s.guest===true;
    if(Array.isArray(s.days))initial.days=[...new Set(s.days.filter(day=>typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)))].sort().slice(-366);
    if([0,1,2,3].includes(s.skin))initial.skin=s.skin;
    settings.muted=s.muted===true;
    if(s.proof){
      const valid=readCode(s.proof);
      if(same(initial.draft,valid.draft))initial.proof=valid.code;
    }
  }catch{/* Recover any usable fields above and discard an unreadable proof. */}
  return initial;
}
function saveStudio(){
  progress.draft=draft;progress.muted=settings.muted;
  if(!temporary){
    try{localStorage.setItem(labKey,JSON.stringify(progress))}
    catch{temporary=true;notifyPlayer('存储受限，进度仅本页有效')}
  }
  if(temporary)$('foot').textContent='存储受限 · 关闭页面后本次进度会丢失';
}
function notifyPlayer(text){
  $('note').textContent=text;$('note').hidden=false;
  clearTimeout(noteTimer);noteTimer=setTimeout(()=>$('note').hidden=true,2400);
}
function showModal(heading,html,focus=''){
  $('sheet').innerHTML='<h2 id="heading">'+heading+'</h2>'+html;
  if(!modal.open)modal.showModal();
  $('sheet').scrollTop=0;
  const target=focus&&modal.querySelector(focus)||modal.querySelector('button:not(:disabled)');
  target?.focus({preventScroll:true});
}
function closeModal(){
  modal.close();document.activeElement?.blur();
}
function soundButton(){
  $('sound').innerHTML=cue(settings.muted?'silent':'sound');
  $('sound').setAttribute('aria-label',settings.muted?'打开声音':'静音');
}
function about(){
  const guide={
    edit:['V2.0 · 自己出题','拖动画格子，右键或橡皮擦除。顶部三行留给新方块。键盘可用方向键和空格绘制，数字 1 至 8 选色，0 擦除。',
      '点下方图标添加方块，点队列中的方块移除。选好目标，自己打通一次就能生成分享码。每次修改都要重新验证。'],
    share:['V2.1 · 分享一道题','分享码只含棋盘、出块、目标和一种通关走法。手动复制给朋友即可，不用登录。导入会检查每一步是否合法。',
      '收题和试解不会影响自己的草稿。点“存到工坊”才会替换，替换后可撤销。'],
    daily:['V2.2 · 每日一题','按设备日期换题，最近七天都能补玩。每天可无限重试，首次过关点亮一颗星。跨日时会给你留足时间完成手中的题。',
      '样题有两周原创局面和两周镜像局面。体验版只记本地完成日期，不设置公开排名。'],
    closet:['V2.3 · 收藏与外观','通过造关、解题和每日挑战解锁三套外观。未解锁也能在这里预览。换装只改风景与配色，方块形状和难度保持不变。',
      '这是独立的设计试玩，所有解锁和设置都只在工坊生效。']
  };
  const [head,...lines]=guide[room];
  showModal(head,lines.map(s=>'<p>'+s+'</p>').join('')+button('close','知道了','gold'));
}
function pieceCanvas(piece){
  return '<canvas width="56" height="56" data-piece="'+piece+'" aria-label="'+pieceName(piece)+'"></canvas>';
}
function paintIcons(){
  for(const c of panel.querySelectorAll('canvas[data-piece]')){
    const p=c.dataset.piece;
    paintQueue(c,isNaN(+p)?p:+p);
  }
  for(const c of panel.querySelectorAll('canvas[data-tile]')){
    const k=+c.dataset.tile,ctx=c.getContext('2d');
    ctx.setTransform(2,0,0,2,0,0);
    if(k===8)crystal(ctx,0,0);else block(ctx,0,0,k-1);
  }
}
function pieceRow(queue,editing=false){
  const items=queue.map((p,i)=>editing?
    chip('data-cut="'+i+'"',pieceCanvas(p),'piece','移除第 '+(i+1)+' 枚'+pieceName(p)):
    '<span class="piece" title="'+pieceName(p)+'">'+pieceCanvas(p)+'</span>');
  if(editing)while(items.length<8)items.push('<span class="piece vacant"></span>');
  return '<div class="queue">'+items.join('')+'</div>';
}
function resizeBoard(size){
  const {width,height}=BOARDS[size],w=width*48,h=height*48;
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  canvas.style.setProperty('--ratio',width/height);
}
function showBoard(d,edit=false){
  resizeBoard(d.size);
  const {width,height}=BOARDS[d.size];
  canvas.tabIndex=edit?0:-1;
  canvas.setAttribute('aria-label',(edit?'编辑棋盘':'关卡预览')+'，'+width+' 列，'+height+' 行');
  const simple={width,height,board:initialBoard(d),busy:true,clearing:[],p:{}};
  paintBoard(simple,0,false);
  if(!edit)return;
  board.save();
  rect(board,0,0,width*16,48,'#131129ac');
  board.fillStyle='#a091c6';board.textAlign='center';board.font='9px Pixel,monospace';
  board.fillText('预留出生区',width*8,26);
  for(let i=0;i<width;i++)rect(board,i*16+2,47,11,.8,'#88649d');
  if(cursor){
    const {x,y}=cursor;
    board.strokeStyle=brush?'#fff3a4':'#ff9497';board.lineWidth=1.5;
    board.strokeRect(x*16+.75,y*16+.75,14.5,14.5);
  }
  board.restore();
}
function selectRoom(next){
  if(stroke)finishStroke();
  room=next;cursor=null;
  if(next==='daily')date=dayNumber();
  if(next==='closet')skinTry=progress.skin;
  refresh();
}
function refresh(){
  body.dataset.room=room;
  body.classList.toggle('playing',!!run);
  $('rooms').hidden=!!run;
  for(const b of $('rooms').children)b.setAttribute('aria-pressed',String(room===b.dataset.room));
  $('about').innerHTML=cue(run?'pause':'help');
  $('about').title=run?'暂停':'设计说明';
  $('about').setAttribute('aria-label',$('about').title);
  useColors(room==='closet'?skinTry:progress.skin);
  if(run)renderRun();
  else if(room==='edit')renderEditor();
  else if(room==='share')renderShare();
  else if(room==='daily')renderDaily();
  else renderCloset();
  paintIcons();
}
function snapshotDraft(){
  return {draft:draftOf(draft),proof:progress.proof};
}
function editDone(before){
  if(same(before.draft,draft))return;
  past.push(before);
  if(past.length>60)past.shift();
  future.length=0;
  progress.proof='';
  saveStudio();refresh();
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
  draft=next.draft;progress.proof=next.proof;cursor=null;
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
  $('caption').textContent=BOARDS[draft.size].width+' × '+BOARDS[draft.size].height+'　'+
    (progress.proof?'已验证':temporary?'仅本页':'草稿已保存');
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
    title('pencil','画棋盘',button('presets','换模板','slim'))+
    '<div id="palette">'+colors+'</div>'+
    '<div class="history">'+button('undo',cue('rewind')+'撤销','',disabled(!past.length))+
      button('redo',cue('rewind')+'重做','',disabled(!future.length))+button('clear','清空')+'</div></div>'+
    '<div class="frame plan">'+title('tiles','排队列','<span>点选移除 · '+draft.queue.length+'/8</span>')+
    pieceRow(draft.queue,true)+'<div id="supply">'+add+'</div>'+
    '<div class="goalRow"><label for="rule">'+cue('flag')+'目标</label><select id="rule">'+options+'</select>'+
    (kind==='remain'?'':'<div class="stepper">'+button('less','−','',disabled(n<=1)+' aria-label="减少目标"')+
      '<b>'+n+({gems:' 颗',lines:' 行',chain:' 轮'})[kind]+'</b>'+button('more','+','',disabled(n>=99)+' aria-label="增加目标"')+'</div>')+'</div>'+
    '<div class="footRow"><span class="'+(issue?'warning':'')+'">'+(issue|| (progress.proof?'验证成功，可分享':'通关后可分享'))+'</span>'+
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

// Sharing is always a local operation. The only clipboard write follows a button press.
function showCodeError(text){
  const e=$('shareStatus');e.textContent=text;e.className='warning';
}
function inspectCode(value){
  paste=value;
  try{incoming=readCode(value)}
  catch(err){showCodeError(err.message);return}
  paste=incoming.code;refresh();sound('hint');
}
async function copyCode(){
  const out=$('outCode');
  if(!out)return;
  out.focus();out.select();out.setSelectionRange(0,out.value.length);
  try{
    await navigator.clipboard.writeText(out.value);
    notifyPlayer('分享码已复制');
  }catch{
    try{if(document.execCommand('copy')){notifyPlayer('分享码已复制');return}}catch{}
    notifyPlayer('已选中分享码，可长按或按 Ctrl+C 复制');
  }
}
function renderShare(){
  const out=tab==='out',parcel=out?(progress.proof?readCode(progress.proof):null):incoming;
  const d=out?draft:parcel?.draft||folio[7].draft;
  const caption=parcel?'题号 '+parcel.stamp:out?'本机草稿':'示例 · 三盏灯';
  showBoard(d);
  $('caption').textContent=caption;
  let controls;
  if(out&&parcel){
    controls=title('check','已验证通关')+'<textarea id="outCode" aria-label="我的分享码" readonly rows="3" spellcheck="false"></textarea>'+
      '<p>只含关卡与通关走法。复制后自行发给朋友。</p>'+
      '<div class="pair">'+button('readOwn','试着收题')+button('copy','复制分享码','gold')+'</div>';
  }else if(out){
    controls=title('lock','先完成一次试玩')+
      '<p>在工坊里亲手解开这道题，就能拿到分享码。改过棋盘、队列或目标后需要重新验证。</p>'+
      '<div class="pair">'+button('receive','试试收题')+button('edit','去造关','gold')+'</div>';
  }else{
    controls=title('letter','粘贴分享码',button('sampleCode','填入示例','slim'))+
      '<textarea id="inputCode" aria-label="收到的分享码" maxlength="280" rows="3" placeholder="MB1-…" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea>'+
      '<p id="shareStatus" role="status">'+(parcel?'验证通过，已确认有解。':'验证后可以试玩，草稿会留在工坊。')+'</p>'+
      '<div class="pair">'+(parcel?button('clone','存到工坊')+button('guest',cue('play')+'开始解题','gold'):button('checkCode','验证分享码','gold'))+'</div>';
  }
  panel.innerHTML='<div class="frame parcel">'+
    '<div class="pair switch">'+button('send','发题','',pressed(out))+button('receive','收题','',pressed(!out))+'</div>'+
    title('flag',shortGoal(d))+'<p>'+d.queue.length+' 步 · '+BOARDS[d.size].width+' 列</p>'+pieceRow(d.queue)+'</div>'+
    '<div class="frame form">'+controls+'</div>';
  if($('outCode'))$('outCode').value=parcel.code;
  if($('inputCode'))$('inputCode').value=paste;
}
function renderDaily(){
  const now=dayNumber(),puzzle=dayPuzzle(date),d=puzzle.draft;
  const days=Array.from({length:7},(_,i)=>now-6+i);
  const solved=progress.days.includes(puzzle.stamp),count=days.filter(n=>progress.days.includes(dayStamp(n))).length;
  showBoard(d);
  $('caption').textContent=puzzle.stamp;
  const strip=days.map(n=>{
    const stamp=dayStamp(n),done=progress.days.includes(stamp);
    const week='日一二三四五六'[new Date(n*86400000).getUTCDay()];
    return chip('data-day="'+n+'"'+pressed(date===n),
      '<small>'+(n===now?'今天':'周'+week)+'</small><b>'+stamp.slice(8)+'</b>'+cue('star'),
      'calendarDay'+(done?' earned':''),stamp+(done?' 已完成':''));
  }).join('');
  panel.innerHTML='<div class="frame daily">'+title('day',date===now?'今日一题':'往日补玩')+
    '<h3>'+puzzle.name+'</h3><p>'+shortGoal(d)+' · '+d.queue.length+' 步</p>'+pieceRow(d.queue)+
    button('dailyPlay',cue('play')+(solved?'再玩一次':'开始挑战'),'gold')+'</div>'+
    '<div class="frame week">'+title('star','近七天','<span>已完成 '+count+'/7</span>')+
    '<div id="calendar">'+strip+'</div>'+
    '<p>每天零点换题。点日期可以补玩，过关后点亮星星。</p></div>';
}
function checkDate(){
  const now=dayNumber();
  if(run||room!=='daily'||now===lastDate)return;
  lastDate=now;date=now;refresh();
}
let lastDate=dayNumber();

const palettes=[
  {name:'原色湖岸',scene:1,need:'初始外观',hues:null},
  {name:'薄荷晴空',scene:0,need:'验证一份工坊草稿',hues:['#c6f18d','#53ead0','#7ebdff','#a899ff','#f9a8b9','#ffe774','#6ad797']},
  {name:'樱桃汽水',scene:1,need:'解开一道收到的题',hues:['#ffb055','#f593ac','#ac99ff','#e081e0','#f75a74','#ffdf57','#86cfb9']},
  {name:'月光邮局',scene:2,need:'完成 3 天每日挑战',hues:['#ffd694','#68ceff','#7c99f4','#c180ff','#ef77c8','#fff768','#85e9db']}
];
const originals=tints.slice();
const unlockedSkin=i=>[true,progress.craft,progress.guest,progress.days.length>=3][i];
const showcase={
  size:0,layout:['.11..33.','15511333','7.5225.7','.45..54.','..6886..','...77...',
    '........','22....22','71.44.17','317..713','443..344','277..772'],queue:[5],goal:['gems',2]
};
function useColors(index){
  const theme=palettes[index];
  for(let i=0;i<tints.length;i++){
    if(!theme.hues){tints[i]=originals[i];continue}
    const color=theme.hues[i];
    const mix=f=>'#'+color.slice(1).match(/../g).map(s=>{
      const n=parseInt(s,16);
      return Math.round(f<=1?n*f:n+(255-n)*(f-1)).toString(16).padStart(2,'0');
    }).join('');
    tints[i]=[mix(.52),mix(.8),color,mix(1.48)];
  }
  chapterBackground(theme.scene);
  friends(settings.motion?performance.now():0);
}
function renderCloset(){
  const item=palettes[skinTry],owned=unlockedSkin(skinTry);
  showBoard(showcase);
  $('caption').textContent=progress.skin===skinTry?'正在使用':owned?'外观预览':'未解锁 · 可预览';
  const skins=palettes.map(({name,hues},i)=>{
    const preview=(hues||originals.map(row=>row[2])).slice(0,5).map(c=>'<b style="background:'+c+'"></b>').join('');
    return chip('data-skin="'+i+'"'+pressed(i===skinTry),'<span class="paletteStrip">'+preview+'</span>'+
      '<span>'+name+cue(progress.skin===i?'check':unlockedSkin(i)?'star':'lock')+'</span>','skin',name);
  }).join('');
  const awards=[
    [progress.craft,'造关师','打通自己的关卡','edit'],
    [progress.guest,'解题家','解开一道分享题','receive'],
    [progress.days.length>=1,'早起的星星','完成一天每日挑战','daily'],
    [progress.days.length>=3,'湖畔常客','每日挑战 '+Math.min(progress.days.length,3)+'/3 天','daily']
  ];
  panel.innerHTML='<div class="frame wardrobe">'+title('tiles','外观')+
    '<div id="swatches">'+skins+'</div><p>'+item.need+'</p>'+
    button('wear',!owned?'试穿中':skinTry===progress.skin?'使用中':'穿上这套','gold',disabled(!owned||skinTry===progress.skin))+'</div>'+
    '<div class="frame awards">'+title('cup','成就','<span>'+awards.filter(a=>a[0]).length+'/4</span>')+
    awards.map(([hit,label,description,action])=>button(action,cue(hit?'star':'lock')+'<b>'+label+'</b><span>'+description+'</span>'+cue('right'),'award'+(hit?' earned':''))).join('')+
    '</div>';
}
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
  else if('day' in d){date=+d.day;refresh()}
  else if('skin' in d){skinTry=+d.skin;refresh()}
  else switch(act){
    case 'presets':presets();break;
    case 'sample':case 'blank':
      closeModal();cursor=null;
      edit(()=>draft=act==='sample'?draftOf(folio[+d.index].draft):blankDraft(+d.size));break;
    case 'clear':edit(()=>draft.layout=[]);break;
    case 'undo':case 'redo':historyStep(act==='undo');return;
    case 'more':case 'less':edit(()=>draft.goal[1]+=act==='more'?1:-1);break;
    case 'test':startRun('edit',draft);return;
    case 'edit':case 'daily':selectRoom(act);break;
    case 'send':case 'receive':
      tab=act==='send'?'out':'in';selectRoom('share');break;
    case 'readOwn':tab='in';inspectCode(progress.proof);break;
    case 'copy':copyCode();return;
    case 'sampleCode':inspectCode(makeCode(folio[7].draft,folio[7].moves));return;
    case 'checkCode':inspectCode($('inputCode').value);return;
    case 'guest':startRun('guest',incoming.draft,incoming);return;
    case 'clone':
      closeModal();
      edit(()=>draft=draftOf(incoming.draft));
      selectRoom('edit');notifyPlayer('已存到工坊，可以撤销');break;
    case 'dailyPlay':{
      const puzzle=dayPuzzle(date);
      startRun('daily',puzzle.draft,puzzle);return;
    }
    case 'wear':
      if(unlockedSkin(skinTry)){
        progress.skin=skinTry;saveStudio();refresh();sound('star');
        notifyPlayer('已换上'+palettes[skinTry].name);
      }
      return;
  }
  sound('open');
}
panel.addEventListener('change',e=>{
  if(e.target.id!=='rule'||stroke)return;
  const kind=e.target.value;
  edit(()=>draft.goal=[kind,kind==='remain'?0:kind==='chain'?2:1]);
});
panel.addEventListener('input',e=>{
  if(e.target.id!=='inputCode')return;
  paste=e.target.value;
  if(incoming){
    const from=e.target.selectionStart,to=e.target.selectionEnd;
    incoming=null;refresh();
    $('inputCode').focus();$('inputCode').setSelectionRange(from,to);
  }
  $('shareStatus').className='';
  $('shareStatus').textContent='验证后可以试玩，草稿会留在工坊。';
});
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b||b.disabled)return;
  unlock();handleButton(b);
  if(e.detail>0)b.blur();
});
document.addEventListener('pointerdown',unlock,{passive:true});
document.addEventListener('keydown',e=>{
  if(modal.open)return;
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
window.addEventListener('resize',()=>{
  if(stroke)finishStroke();
  gesture=cursor=null;
  chapterBackground(palettes[room==='closet'?skinTry:progress.skin].scene);
});
