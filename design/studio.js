// The playground never reads or writes a released-game save key.
const labKey='my-blocks.design.lake.v1';
const root=document;
const modal=$('modal'),canvas=$('board'),panel=$('panel'),body=document.body;
const settings={ghost:true,range:true,fx:true,music:true,muted:false,
  motion:!matchMedia('(prefers-reduced-motion: reduce)').matches};
let temporary=false,noteTimer,room='edit',tab='out',incoming=null,paste='',date=dayNumber(),skinTry=0;
let progress=readStudio(),draft=progress.draft,brush=2,stroke=null,cursor=null;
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
function editCaption(){
  return BOARDS[draft.size].width+' × '+BOARDS[draft.size].height+'　'+
    (progress.proof?'已验证':temporary?'仅本页':'草稿已保存');
}
function validationLabel(){return progress.proof?'验证成功，可分享':'通关后可分享'}
function roomButton(b){
  const d=b.dataset,act=d.do;
  if('day' in d){date=+d.day;refresh()}
  else if('skin' in d){skinTry=+d.skin;refresh()}
  else switch(act){
    default:shareButton(act);break;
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
function idleStudio(){checkDate()}
function scheduleFrame(){requestAnimationFrame(frame)}
function appKeys(){return false}
function soundChanged(){saveStudio()}
