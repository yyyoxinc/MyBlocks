// Pixel sprites and three small landscape paintings. No additional image files.
Object.assign(icons,{
  tiles:'M1 1h6v6H1zM9 1h6v6H9zM1 9h6v6H1zM9 9h6v6H9z',
  flag:'M2 1h2v1h5v1h5v8H9v-1H4v5H2z',
  rewind:'M6 1v3h5v1h2v1h1v2h1v4h-1v2h-2v1H6v-2h5v-1h1V8h-2V7H6v3H5V9H4V8H3V7H2V6H1V5h1V4h1V3h1V2h1V1z',
  bulb:'M5 0h6v1h2v2h1v5h-1v2h-2v2H5v-2H3V8H2V3h1V1h2z M5 3h3v1H6v3H4V4h1z M5 13h6v2H9v1H7v-1H5z',
  lock:'M5 0h6v1h1v1h1v4h2v9H1V6h2V2h1V1h1zM6 2v1H5v3h6V3h-1V2zM7 8v4h2V8z',
  clock:'M5 1h6v1h2v1h1v2h1v6h-1v2h-1v1h-2v1H5v-1H3v-1H2v-2H1V5h1V3h1V2h2zM5 3v1H4v1H3v6h1v1h1v1h6v-1h1v-1h1V5h-1V4h-1V3z M7 4h2v4h2v2H7z',
  crown:'M0 3h2v1h1v1h1v1h1V5h1V4h1V2h2v2h1v1h1v1h1V5h1V4h1V3h2v3h-1v3h-1v2H2V9H1V6H0zM2 12h12v2H2z',
  check:'M1 8h1V7h1V6h1v1h1v1h1v1h1V8h1V7h1V6h1V5h1V4h1V3h1V2h1v1h1v1h1v1h-1v1h-1v1h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H8v1H6v-1H5v-1H4v-1H3v-1H2V9H1z'
});
function crystal(c,x,y){
  rect(c,x,y,16,16,'#150f2f');
  rect(c,x+1,y+1,14,14,'#704294');
  rect(c,x+2,y+2,12,12,'#38225f');
  for(let j=0;j<14;j++){
    const r=Math.min(j+1,14-j);
    rect(c,x+8-r,y+j+1,2*r,1,j<7?'#f9faff':'#8dfafa');
    if(r>1)rect(c,x+9-r,y+j+1,2*r-2,1,j<7?'#5df2fe':'#439acf');
    if(r>3)rect(c,x+11-r,y+j+1,r-3,1,j<7?'#c6fffe':'#2266a5');
  }
  rect(c,x+7,y+4,2,7,'white');rect(c,x+5,y+7,6,1,'white');
}
function drawAdvice(c,g){
  if(!g.guide)return;
  c.save();
  for(const [x,y] of g.guide.cells){
    const a=x*16,b=y*16;
    rect(c,a,b,16,16,'#ffd76266');
    for(const dx of [0,1])for(const dy of [0,1]){
      rect(c,a+dx*11,b+dy*14,5,2,'#fff36d');
      rect(c,a+dx*14,b+dy*11,2,5,'#fff36d');
    }
    sparkle(c,a+8,b+8,2);
  }
  c.restore();
}
function questIcon(c){
  c.clearRect(0,0,64,48);
  for(let i=0;i<3;i++){
    for(let j=0;j<=i;j++)block(c,i*16+4,32-j*13,[1,2,3][i]);
  }
  rect(c,42,1,2,15,'#fff3b2');rect(c,44,1,13,4,'#ff515c');
  rect(c,44,5,10,3,'#ff9255');rect(c,44,8,6,2,'#ffd06a');
  sparkle(c,13,15,4);sparkle(c,55,28,2);
}
function paintQueue(canvas,piece,rotation=0){
  const c=canvas.getContext('2d'),side=canvas.width;
  c.clearRect(0,0,side,side);
  if(isPower(piece))powerIcon(c,piece,4,4,side-8,true);
  else{
    const cells=turnCells(piece,rotation);
    const unit=Math.max(widthOf(cells),heightOf(cells))<3?20:16;
    c.save();
    c.translate((side-unit*widthOf(cells))/2,(side-unit*heightOf(cells))/2);
    c.scale(unit/16,unit/16);
    for(const [x,y] of cells)block(c,x*16,y*16,piece);
    c.restore();
  }
}
function paintMiniBoard(canvas,g){
  const c=canvas.getContext('2d');
  canvas.width=g.width*16;canvas.height=g.height*16;
  rect(c,0,0,canvas.width,canvas.height,'#16122d');
  for(let j=0;j<g.height;j++)for(let i=0;i<g.width;i++){
    const id=g.board[j][i],x=i*16,y=j*16;
    rect(c,x+1,y+1,15,15,'#241c40');
    if(id===JEWEL)crystal(c,x,y);
    else if(id)block(c,x,y,id-1);
  }
  if(!g.busy){
    for(const [x,y] of g.p.cells){
      const a=(x+g.p.x)*16,b=(y+g.p.y)*16;
      if(g.power)powerIcon(c,g.power,a,b,16,true);
      else block(c,a,b,g.p.id);
    }
  }
}

const shores=[
  {sky:['#357cac','#6dd3d0','#ffdeb0'],light:'#fff6bf',cloud:'#fff5d8',
   water:['#ffdfad','#42bbbb','#22668e'],peaks:['#67afae','#3d9399','#216d7d','#174663','#12294c'],leaf:'#4eaf91'},
  {sky:['#42266f','#e56496','#ffb55d'],light:'#fff8a9',cloud:'#ffc684',
   water:['#ff9d61','#aa477d','#462964'],peaks:['#cd6383','#883f75','#522e6b','#39245a','#1a163d'],leaf:'#ab4e7d'},
  {sky:['#15153e','#41499d','#b673bf'],light:'#fffbd5',cloud:'#bba5f9',
   water:['#a46eb9','#3b478d','#161a48'],peaks:['#674b9e','#473e86','#312e6a','#232253','#100f31'],leaf:'#5e61a4'}
];
function paintShore(c,chapter){
  const {width:w,height:h}=c.canvas,theme=shores[chapter],night=chapter===2;
  let seed=12345+chapter*777;
  const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(n*seed/4294967296)};
  const p=(x,y,a,b,col)=>rect(c,Math.round(x),Math.round(y),Math.ceil(a),Math.ceil(b),col);
  const water=Math.round(h*.64),sx=Math.floor(w*(chapter===1?.66:.72)),sy=Math.floor(h*(night?.26:.42));
  function skyBand(y0,y1,colors){
    const g=c.createLinearGradient(0,y0,0,y1);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    p(0,y0,w,y1-y0,g);
  }
  function disc(x,y,r,color){
    for(let j=-r;j<=r;j++){
      const half=Math.round(Math.sqrt(r*r-j*j));
      p(x-half,y+j,2*half+1,1,color);
    }
  }
  skyBand(0,water,theme.sky);skyBand(water,h,theme.water);
  if(night){
    for(let x=0;x<w;x++){
      const y=Math.round(h*(.14+.065*Math.sin(x*.034)+.042*Math.cos(x*.052)));
      const g=c.createLinearGradient(0,0,0,y+h*.14);
      g.addColorStop(0,'#559ad700');g.addColorStop(.72,'#6bd6eb55');g.addColorStop(1,'#7edff100');
      p(x,0,1,y+h*.14,g);
    }
  }
  const radius=Math.max(7,Math.floor(Math.min(h*.115,w*.098)));
  for(let r=6;r>1;r--){
    c.globalAlpha=night?.034:.065;
    disc(sx,sy,Math.round(radius*(1+r*.37)),theme.light);
  }
  c.globalAlpha=1;
  if(chapter)for(let i=0;i<w/2;i++){
    const x=rand(w),y=rand(Math.round(h*(night?.52:.31)));
    c.globalAlpha=(rand(8)+2)/10;
    if(i%19===0)sparkle(c,x,y,1);else p(x,y,1,1,theme.light);
  }
  c.globalAlpha=1;
  disc(sx,sy,radius,theme.light);
  if(night)disc(sx+Math.round(radius*.41),sy-Math.round(radius*.29),Math.round(radius*.82),'#383d88');
  for(let i=0;i<w/16;i++){
    const x=rand(w),y=rand(Math.floor(water*.67))+water*.18;
    c.globalAlpha=night?.09:.28;
    for(let j=0;j<5;j++)p(x+rand(32)-16,y+rand(5),8+rand(26),1+rand(3),theme.cloud);
    c.globalAlpha=night?.12:.48;p(x-5,y+7,11+rand(24),1,theme.cloud);
  }
  c.globalAlpha=1;
  // Distant broken ridges and their reflections.
  for(let plane=0;plane<3;plane++){
    let jitter=0;
    for(let x=0;x<w;x++){
      const a=x/w,b=Math.abs(a-.68),edge=Math.min(1,b*2.7);
      jitter=jitter*.83+rand(5)*.4-.8;
      const v=Math.abs(Math.sin(a*(10+plane*3)+plane*.6+chapter*.8))*.6+
        Math.sin(a*27+plane*5)*.16+Math.sin(a*52+2)*.1;
      const elevation=(3-plane)*h*.105*(.19+edge*(.45+v))+jitter;
      const y=water-Math.max(1,Math.round(elevation)),color=theme.peaks[plane];
      p(x,y,1,water-y,color);
      if(!plane&&v>.5&&elevation>h*.21)p(x,y,1,(v-.48)*h*.055+rand(3),'#fff1e47a');
      if(plane===2&&rand(3)===0)p(x,y-rand(4),1,6,color);
      c.globalAlpha=.30;p(x,water,1,Math.max(1,Math.floor((water-y)*.42)),color);c.globalAlpha=1;
    }
  }
  for(let i=0;i<w*1.8;i++){
    const y=water+rand(h-water),x=rand(w),hit=Math.abs(x-sx)<radius*.6+(y-water)*.24;
    c.globalAlpha=hit?.58:.13;p(x,y,rand(12)+1,1,hit?theme.light:theme.cloud);
  }
  c.globalAlpha=1;
  function fir(x,y,height,color,lit){
    p(x-1,y-height,2,height,color);
    for(let j=1;j<height*.91;j++){
      const size=Math.max(1,Math.round(j*(.16+(j%Math.ceil(height/5))/height*.53)));
      p(x-size,y-height+j,2*size+1,1,color);
      if(lit&&j>3&&rand(4)===0)p(x+size-1,y-height+j,2,1,theme.leaf);
    }
  }
  for(let i=0;i<2;i++){
    const right=!!i,layer=theme.peaks[3],dir=right?-1:1;
    const span=w*(right?.21:.38);
    for(let k=0;k<span;k++){
      const near=1-k/span,x=right?w-1-k:k;
      const y=water+Math.round(h*.18*near);
      p(x,y-h*.16*near,1,h*.16*near+1,layer);
      if(!rand(4))fir(x,Math.round(y-h*.1*near),Math.round((.04+near*.2)*h)+rand(10),layer,false);
      if(!rand(5))p(x,y,dir*(rand(9)+2),1,theme.peaks[2]);
    }
  }
  const ink=theme.peaks[4],shore=Math.round(h*.84);
  // A small jetty with a lantern and a cottage on the opposite bank.
  const cabinX=Math.floor(w*.214),unit=Math.max(1,Math.round(Math.min(w/200,h/122)));
  c.save();c.translate(cabinX,shore);c.scale(unit,unit);
  p(-80,-3,88,5,ink);p(0,0,27,2,ink);p(4,2,2,5,ink);p(23,2,2,6,ink);
  p(-13,-15,23,14,ink);p(-13,-12,12,10,'#7d4753');
  for(let j=0;j<10;j++)p(-17+j,-13-j,31-j*2,1,ink);
  for(let j=0;j<8;j++)p(-16+j,-14-j,10,1,'#b25357');
  p(-11,-11,5,5,'#ffa042');p(-10,-10,3,3,theme.light);
  p(3,-11,4,5,'#ffe996');p(-2,-8,3,6,'#a24e49');p(6,-21,3,6,ink);
  p(19,-9,1,10,ink);p(18,-8,3,4,'#ff9e40');p(19,-7,1,2,'#fff6c2');
  c.restore();
  for(let x=0;x<w;x++){
    const a=x/w;
    const edge=Math.max(0,1-a/.27,1-(1-a)/.25);
    if(!edge)continue;
    const y=Math.round(h-h*.155*edge+.8*Math.sin(x*.25));
    p(x,y,1,h-y+2,ink);
    if(a<.15||a>.9){
      if(!rand(8))fir(x,y,Math.round(h*edge*(.18+rand(24)*.01)),ink,true);
      if(!rand(3))p(x,y-rand(5),1,5,ink);
    }
    if(!rand(6))p(x,y,3,1,theme.leaf);
  }
  if(!night)for(let i=0;i<3;i++){
    const x=Math.round(w*.46)+i*10,y=Math.round(h*.26)+Math.abs(i-1)*4;
    p(x,y,3,1,ink);p(x-2,y-1,2,1,ink);p(x+3,y-1,2,1,ink);
  }
}
function chapterBackground(chapter,backdrop=$('chapterSky')){
  const enabled=Number.isInteger(chapter);
  backdrop.hidden=!enabled;
  if(!enabled)return;
  const w=Math.max(168,Math.round(320*innerWidth/innerHeight));
  if(backdrop.width===w&&backdrop.dataset.scene===String(chapter))return;
  backdrop.width=w;backdrop.height=320;backdrop.dataset.scene=chapter;
  paintShore(backdrop.getContext('2d'),chapter);
}
function lakeLights(t,sky=$('chapterSky'),air=$('air')){
  const c=air.getContext('2d'),w=sky.width;
  if(c.canvas.width!==w){c.canvas.width=w;c.canvas.height=320}
  c.clearRect(0,0,w,320);
  for(let i=0;i<48;i++){
    const x=Math.floor(i*139%w+3*Math.sin(t/1130+i));
    const y=Math.floor(210+i*17%100+Math.sin(t/977+i));
    const phase=Math.sin(i*71+t/642);
    c.globalAlpha=.35+phase*.34;
    rect(c,x,y,1+i%4,1,'#fff8cb');
    if(phase>.8&&i%8===0)sparkle(c,x,y,1);
  }
  c.globalAlpha=1;
}
