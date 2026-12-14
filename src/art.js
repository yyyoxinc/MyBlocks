const $=id=>document.getElementById(id);
const icons={
  swap:'M1 4h9V1h2v2h2v1h2v2h-2v1h-2v2h-2V6H1zM15 10H6V7H4v2H2v1H0v2h2v1h2v2h2v-3h9z',
  play:'M4 1h2v1h2v1h2v1h2v1h2v2h2v2h-2v2h-2v1h-2v1H8v1H6v1H4z',
  cup:'M3 1h10v2h3v5h-2v1h-2v1H9v2h3v1h1v2H3v-2h1v-1h3v-2H4V9H2V8H0V3h3zM2 5v2h2V5zm10 0v2h2V5zM5 3v3h1V4h2V3z',
  gear:'M6 0h4v2h2V1h2v1h1v2h-1v2h2v4h-2v2h1v2h-1v1h-2v-1h-2v2H6v-2H4v1H2v-1H1v-2h1v-2H0V6h2V4H1V2h1V1h2v1h2zM6 5v1H5v4h1v1h4v-1h1V6h-1V5z',
  full:'M1 1h6v2H3v4H1zm8 0h6v6h-2V3H9zM1 9h2v4h4v2H1zm12 0h2v6H9v-2h4z',
  shrink:'M5 1h2v6H1V5h4zm4 0h2v4h4v2H9zM1 9h6v6H5v-4H1zm8 0h6v2h-4v4H9z',
  help:'M4 1h8v1h2v5h-2v1h-2v2H7V7h2V6h2V4H5v2H2V3h2zM7 12h3v3H7z',
  sound:'M0 5h3V4h2V2h2V1h1v14H7v-1H5v-2H3v-1H0zm10 0h1v1h1v4h-1v1h-1zm2-4h1v1h1v2h1v2h1v4h-1v2h-1v2h-1v1h-1v-2h1v-2h1V5h-1V3h-1z',
  silent:'M0 5h3V4h2V2h2V1h1v14H7v-1H5v-2H3v-1H0zm10 0h2v2h2V5h2v2h-2v2h2v2h-2V9h-2v2h-2V9h2V7h-2z',
  pause:'M3 2h4v12H3zm6 0h4v12H9z',
  star:'M7 0h2v2h1v3h5v2h-1v1h-1v1h-1v2h1v4h-2v-1H9v-1H7v1H5v1H3v-4h1V9H3V8H2V7H1V5h5V2h1z',
  left:'M7 1h2v4h6v6H9v4H7v-2H5v-2H3V9H1V7h2V5h2V3h2z',
  right:'M7 1h2v2h2v2h2v2h2v2h-2v2h-2v2H9v2H7v-4H1V5h6z',
  down:'M5 1h6v6h4v2h-2v2h-2v2H9v2H7v-2H5v-2H3V9H1V7h4z',
  drop:'M5 0h6v5h4v1h-2v2h-2v2H9v2H7v-2H5V8H3V6H1V5h4zM1 13h14v2H1z',
  turn:'M4 1h7v1h1v1h1v1h1V2h2v7H9V7h2V5h-1V4H5v1H4v1H3v4h1v1h1v1h6v2h-1v1H4v-1H2v-2H1v-2H0V6h1V4h1V2h2z'
};
function svg(name){return '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill-rule="evenodd" d="'+icons[name]+'"/></svg>'}
function decorate(root=document){root.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=svg(i.dataset.icon))}
function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
function sparkle(c,x,y,s){
  rect(c,x-s,y,s*2+1,1,'#fff383');
  rect(c,x,y-s-1,1,s*2+3,'#fff383');
  rect(c,x-1,y-1,3,3,'#fffad0');
}
function logo(){
  // Four custom 20×20 logotype glyphs, built from thick stepped strokes.
  const c=document.querySelector('.title').getContext('2d'), px=[];
  function line(n,...points){
    let [x,y]=points[0];
    for(let [u,v] of points){
      const steps=Math.max(Math.abs(u-x),Math.abs(v-y),1);
      for(let i=0;i<=steps;i++){
        const a=Math.round(x+(u-x)*i/steps),b=Math.round(y+(v-y)*i/steps);
        px.push([17+69*n+3*a+Math.floor((12-b)*.51),9+b*3]);
      }
      x=u;y=v;
    }
  }
  line(0,[1,2],[7,0]);line(0,[4,2],[4,17],[2,17]);
  line(0,[0,6],[17,6]);line(0,[0,13],[7,11]);
  line(0,[10,0],[10,6],[11,11],[13,15],[15,17],[17,17],[17,15]);
  line(0,[16,9],[13,12],[8,17]);line(0,[14,0],[16,2]);
  line(1,[4,0],[2,3]);line(1,[0,17],[0,3],[6,3],[6,17]);
  line(1,[0,9],[6,9]);line(1,[0,16],[6,16]);
  line(1,[11,0],[10,4],[8,7]);line(1,[11,3],[17,3],[17,15],[16,17],[13,17]);
  line(1,[10,9],[12,12]);
  line(2,[7,0],[9,2]);line(2,[0,4],[17,4]);
  line(2,[6,4],[6,8],[5,12],[3,15],[1,17]);
  line(2,[6,9],[15,9],[15,14],[14,17],[10,17]);
  line(3,[3,1],[3,13]);line(3,[0,6],[6,6]);line(3,[0,15],[6,13]);
  line(3,[8,3],[16,3],[16,10]);line(3,[7,10],[18,10]);
  line(3,[11,0],[11,9],[10,13],[6,17]);line(3,[12,11],[14,14],[18,17]);
  function paint(pad,dy,color){
    for(const [x,y] of px)rect(c,x-pad,y-pad+dy,5+pad*2,5+pad*2,color);
  }
  for(let i=9;i>=0;i--)paint(5,i,'#211029');
  paint(1,8,'#742039');paint(1,6,'#bd3833');paint(1,4,'#ef6529');
  paint(1,0,'#fff5b3');
  const gold=c.createLinearGradient(0,8,0,63);
  ['#ffeb84','#ffda53','#ffcd3f','#ffaf2a','#ff9120'].forEach((v,i)=>gold.addColorStop(i/4,v));
  paint(.55,1.6,gold);
  sparkle(c,31,29,2);sparkle(c,259,39,2);sparkle(c,158,24,2);
  sparkle(c,6,52,4);sparkle(c,293,20,4);
  document.querySelectorAll('.title')[1].getContext('2d').drawImage(c.canvas,0,0);
  const d=document.querySelector('.subtitle').getContext('2d');
  const letters={
    M:[17,27,31,21,17,17,17],Y:[17,17,10,4,4,4,4],B:[30,17,17,30,17,17,30],
    L:[16,16,16,16,16,16,31],O:[14,17,17,17,17,17,14],C:[15,16,16,16,16,16,15],
    K:[17,18,20,24,20,18,17],S:[15,16,16,14,1,1,30]
  };
  function subtitle(dx,dy,color){
    [...'MY BLOCKS'].forEach((a,i)=>letters[a]?.forEach((row,j)=>{
      for(let k=0;k<5;k++)if(row&(16>>k))rect(d,33+dx+i*9+k,3+j+dy,1,1,color);
    }));
    for(const x of [5,119])rect(d,x+dx,6+dy,21,1,color);
  }
  for(let x=-1;x<=1;x++)for(let y=-1;y<=2;y++)subtitle(x,y,'#230d26');
  subtitle(0,1,'#de682f');subtitle(0,0,'#ffdc72');
  document.querySelectorAll('.subtitle')[1].getContext('2d').drawImage(d.canvas,0,0);
}
const tints=[
  ['#f18c21','#ffb724','#ffcf49','#ffe571'],
  ['#107d91','#22b5bd','#49dad2','#8ff7d9'],
  ['#4c48ad','#6375d7','#809dfa','#afd2ff'],
  ['#893db4','#af51d3','#d574f2','#f9a0ff'],
  ['#bc2856','#ee405f','#ff6876','#ff9c90'],
  ['#d9792c','#ff9c20','#ffc22c','#fff074'],
  ['#187c59','#38b779','#72dc84','#affc8f']
];
function block(c,x,y,id){
  const [a,b,d,e]=tints[id];
  rect(c,x+1,y,14,16,'#160e27');rect(c,x,y+1,16,14,'#160e27');
  rect(c,x+2,y+1,12,14,a);rect(c,x+1,y+2,14,12,a);
  rect(c,x+1,y+2,13,11,b);rect(c,x+2,y+1,11,13,b);
  rect(c,x+2,y+2,11,10,d);rect(c,x+2,y+1,11,1,e);
  rect(c,x+1,y+2,1,9,e);rect(c,x+2,y+12,10,1,d);
  rect(c,x+2,y+2,4,1,'#fffcd6');rect(c,x+2,y+3,2,1,'#fffcd6');rect(c,x+2,y+4,1,1,'#fffcd6');
  if(id===5){
    c.save();c.translate(x+3,y+3);c.scale(.6,.6);c.fillStyle='#fffbd4';c.fill(new Path2D(icons.star));c.restore();
  }
}
function friends(t,target=$('friends')){
  const c=target.getContext('2d');
  c.clearRect(0,0,88,32);
  const step=Math.floor(t/250)%8;
  function pal(x,y,id,blink){
    block(c,x,y,id);
    for(const v of [5,10]){
      rect(c,x+v,y+7,1,blink?1:3,'#241133');
      rect(c,x+(v===5?3:11),y+9,2,1,'#ef8365');
    }
    rect(c,x+7,y+10,2,1,'#581833');
  }
  pal(28,16,1,Math.floor(t/190)%30===10);
  pal(44,16,4,Math.floor(t/180)%30===22);
  pal(36,step===0?0:step===1?1:2,0,Math.floor(t/170)%28===14);
  sparkle(c,20,16,step<4?3:2);sparkle(c,65,11,step<4?2:3);
  rect(c,11,23,2,2,'#ffefb2');rect(c,75,21,2,2,'#ffefb2');
}
function scenery(t){
  const c=$('air').getContext('2d');
  const aspect=innerWidth/innerHeight;
  const narrow=aspect<=1.3;
  const scale=narrow?320*(1672/941)/Math.max(.1,aspect):568;
  const w=narrow?Math.round(320*aspect):568;
  if(c.canvas.width!==w){c.canvas.width=w;c.canvas.height=320}
  c.clearRect(0,0,w,320);
  const x0=narrow?Math.round((w-scale)*(aspect<=1?.10:.27)):0;
  c.save();c.translate(x0,0);c.scale(scale/568,1);
  // Amber glints on the windows and subtle wind streaks above the water.
  const glow=.1+.07*Math.sin(t/607)+.035*Math.sin(t/131);
  c.globalAlpha=glow;
  rect(c,36,253,11,10,'#ffed96');rect(c,72,252,12,11,'#fff99e');
  for(let i=0;i<3;i++){
    c.globalAlpha=.23;
    const x=Math.floor((t/640+i*193)%700)-90,y=44+35*i;
    rect(c,x,y,18,1,'#ffd29b');rect(c,x+10,y-1,23,1,'#ffd29b');
    rect(c,x+37,y-1,5,1,'#ffd29b');
  }
  for(let i=0;i<30;i++){
    const n=i*739;
    const v=Math.sin(t*.0015+i*97);
    const x=Math.floor((n%566)+Math.sin(t*.00035+n)*7);
    const y=Math.floor(207+n%102+v*4);
    c.globalAlpha=.4+v*.35;
    rect(c,x-1,y-1,3,3,'#ffb93455');rect(c,x,y,1,1,'#fffd85');
    if(i%5===0 && v>.72)sparkle(c,x,y,1);
  }
  for(let i=0;i<26;i++){
    c.globalAlpha=.5+.45*Math.sin(i*73+t/350);
    const x=Math.floor(453+(i*157)%71+4*Math.sin(t/800+i));
    rect(c,x,259+i*2,i%6+1,1,'#ffef8d');
  }
  for(let i=0;i<4;i++){
    const v=(t/4300+i/4)%1;
    c.globalAlpha=.5*(1-v);
    const x=Math.round(65-v*10+2*Math.sin(10*v)),y=216-Math.floor(24*v);
    rect(c,x,y,2+Math.floor(4*v),3,'#ffcaae');
  }
  for(let i=0;i<3;i++){
    const x=Math.floor(600-(t/150)%680)+i*9,y=Math.floor(109-i*4+Math.sin(t/800+i)*2);
    c.globalAlpha=.8;
    rect(c,x,y,3,1,'#542549');
    const offset=Math.sin(t/170+i)>0?-1:1;
    rect(c,x-2,y+offset,2,1,'#542549');rect(c,x+3,y+offset,2,1,'#542549');
  }
  c.restore();
}
const board=$('board').getContext('2d');
const CELL=16;
let sparks=[],trail=null;
function paintBoard(g,dt,effects,c=board,swipe=gesture){
  const {width:W,height:H}=g;
  const scale=c.canvas.width/(W*CELL);
  c.setTransform(scale,0,0,scale,0,0);
  rect(c,0,0,W*CELL,H*CELL,'#18132e');
  // Draw each grid line once. Mark every fifth cell on wide boards for easier aiming.
  const grid=Math.ceil(c.canvas.width/Math.max(1,c.canvas.clientWidth*devicePixelRatio))/scale;
  const line=i=>W<20?'#37224b':i%5?'#281d3e':'#45305a';
  for(let i=0;i<W;i++)rect(c,i*CELL,0,grid,H*CELL,line(i));
  for(let j=0;j<H;j++)rect(c,0,j*CELL,W*CELL,grid,line(j));
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const x=i*CELL,y=j*CELL;
    if(W<20)rect(c,x,y,.65,.65,'#6a4368');
    const id=g.board[j][i];
    if(!id)continue;
    if(id===JEWEL)crystal(c,x,y);
    else if(W<50)block(c,x,y,id-1);
    else{
      rect(c,x+1,y+1,14,14,tints[id-1][2]);
      rect(c,x+1,y+1,14,3,tints[id-1][3]);
    }
  }
  if(!g.busy){
    const p=g.p,land=g.landing();
    if(settings.ghost && land!==p.y){
      const lit=swipe?.ready;
      for(const [a,b] of p.cells){
        const x=(a+p.x)*16,y=(b+land)*16;
        rect(c,x+1,y+1,14,14,lit?'#ffdb68b0':W>=20?'#ffeac868':'#ffeac831');
        c.strokeStyle=lit?'#fff7ac':'#ffebb6af';c.lineWidth=Math.max(lit?1.25:.7,grid);c.setLineDash(lit||W>=20?[]:[2,2]);
        c.strokeRect(x+1,y+1,14,14);c.setLineDash([]);
      }
    }
    if(g.guide)drawAdvice(c,g);
    if(g.power){
      if(settings.range)drawArea(c,g,land,grid,effects);
      if(W>=50)rect(c,p.x*16,p.y*16,16,16,powerColors[g.power]);
      powerIcon(c,g.power,p.x*16,p.y*16,16,effects&&Math.floor(performance.now()/135)%2);
    }else p.cells.forEach(([x,y])=>block(c,(p.x+x)*16,(p.y+y)*16,p.id));
  }
  for(const r of g.clearing){
    c.globalAlpha=Math.min(1,g.delay/125);
    rect(c,0,r*16,W*16,16,'#fff0b2');c.globalAlpha=1;
  }
  if(trail&&effects){
    c.globalAlpha=trail.time/500;
    const {p,y}=trail;
    for(const [a,b] of p.cells){
      const from=(p.y+b)*16,to=(y+b)*16;
      const x=(p.x+a)*16;
      rect(c,x+3,from,10,to-from,tints[p.id][3]);
      rect(c,x+2,from,1,to-from,'#fffcab');
      rect(c,x+1,to+1,14,14,'#fffedc');
    }
    c.globalAlpha=1;trail.time-=dt;if(trail.time<=0)trail=null;
  }
  if(g.phase==='strike')drawStrike(c,g,effects);
  if(effects)for(const s of sparks){
    s.x+=s.dx*dt;s.y+=s.dy*dt;s.dy+=.00023*dt;s.ttl-=dt;
    c.globalAlpha=Math.min(1,Math.max(0,s.ttl/160));rect(c,Math.floor(s.x),Math.floor(s.y),2,2,s.color);
  }
  c.globalAlpha=1;
  sparks=effects?sparks.filter(s=>s.ttl>0):[];
}
function burst(x,y,palette,count){
  for(let i=0;i<count;i++)sparks.push({x,y,color:palette[i%palette.length],
    dx:Math.random()*.09-.045,dy:-.03-Math.random()*.065,ttl:200+Math.random()*450});
}
function paintNext(id,power){
  const cells=FORMS[id],c=$('preview').getContext('2d');
  c.setTransform(3,0,0,3,0,0);
  c.clearRect(0,0,64,48);
  if(power){powerIcon(c,power,12,4,40,settings.motion&&Math.floor(performance.now()/135)%2);return}
  for(const [x,y] of cells)block(c,32-widthOf(cells)*8+x*16,24-heightOf(cells)*8+y*16,id);
}
