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
  paintBoard(simple,0,false,board,null);
  if(!edit)return;
  board.save();
  rect(board,0,0,width*16,48,'#131129ac');
  board.fillStyle='#a091c6';board.textAlign='center';board.font='9px Pixel,monospace';
  board.fillText('预留出生区',width*8,26);
  for(let i=0;i<width;i++)rect(board,i*16+2,47,11,.8,'#88649d');
  // Mark full starting rows even when the tools are zoomed in.
  d.layout.forEach((row,i)=>{
    if(row.includes('.'))return;
    const y=(height-d.layout.length+i)*16;
    board.strokeStyle='#ffb29a';board.lineWidth=1.5;
    board.strokeRect(.75,y+.75,width*16-1.5,14.5);
    for(const x of [0,width*16-6]){
      rect(board,x,y+3,6,10,'#772744');
      rect(board,x+2,y+4,2,4,'#fff6bd');
      rect(board,x+2,y+10,2,2,'#fff6bd');
    }
  });
  if(cursor){
    const {x,y}=cursor;
    board.strokeStyle=brush?'#fff3a4':'#ff9497';board.lineWidth=1.5;
    board.strokeRect(x*16+.75,y*16+.75,14.5,14.5);
  }
  board.restore();
}
