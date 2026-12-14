// All icons use the same 16-pixel grid as the pieces.
const powerColors={bomb:'#ffac59',bolt:'#60eaff',laser:'#ff6f8d',repair:'#66ffb6'};
function powerIcon(c,kind,x,y,size,pulse=false){
  c.save();c.translate(x,y);c.scale(size/16,size/16);
  const color=powerColors[kind],p=(x,y,w,h,t)=>rect(c,x,y,w,h,t);
  const white='#fffcd6',dark='#201736';
  if(kind==='bomb'){
    p(8,2,3,4,'#c86c44');p(10,1,3,2,'#ff8841');
    p(5,3,5,2,'#f69a53');
    for(const [a,b,d,e] of [[4,4,7,12],[2,6,11,8],[1,8,13,4]])p(a,b,d,e,color);
    p(4,5,7,10,dark);p(3,6,9,8,dark);p(2,8,11,4,dark);
    p(4,6,6,6,'#665298');p(5,10,6,3,'#362558');
    p(4,7,2,3,white);p(6,6,2,2,white);p(9,13,2,1,'#ee6c58');
    p(11,1,5,1,'#fff044');p(13,0,1,5,'#ffe445');p(12,1,3,2,pulse?'#ff6839':white);
  }else if(kind==='bolt'){
    for(const [i,j,w] of [[7,0,7],[6,2,7],[5,4,7],[3,6,11],[2,8,11],[6,10,5],[5,12,4],[4,14,3]])p(i,j,w,2,'#2375c2');
    for(let i=0;i<6;i++)p(8-Math.floor(i*.8),i+1,5,1,color);
    p(3,7,10,2,color);
    for(let i=0;i<6;i++)p(7-Math.floor(i*.5),i+9,Math.max(1,5-i*.65),1,color);
    for(let i=0;i<6;i++)p(9-Math.floor(i*.8),i+1,2,1,white);
    p(5,7,6,1,white);p(7,9,2,2,white);
    if(pulse){p(1,2,2,2,white);p(13,12,2,2,white)}
  }else if(kind==='laser'){
    p(0,6,16,4,'#b51c56');p(0,7,16,2,white);
    p(4,3,8,10,'#ee3861');p(3,5,10,6,'#fc465f');
    p(6,1,4,14,color);p(5,4,6,8,color);p(2,6,12,4,color);
    p(6,5,4,6,white);p(0,7,16,2,white);p(7,3,2,10,white);
    if(pulse){p(0,3,3,1,color);p(13,12,3,1,color)}
  }else{
    for(let j=0;j<8;j++){
      const w=Math.min(7,1+j);
      p(8-w,j,2*w,1,color);p(8-w,15-j,2*w,1,'#27bf9f');
      if(j>1){p(9-w,j,w-1,1,'#b9ffbf');p(8,15-j,w-1,1,'#229782')}
    }
    p(3,6,10,4,'#117969');p(6,3,4,10,'#117969');p(4,7,8,2,white);p(7,4,2,8,white);
    if(pulse)sparkle(c,13,3,2);
  }
  c.restore();
}
function paintCards(){
  for(const canvas of modal.querySelectorAll('canvas')){
    const c=canvas.getContext('2d'),{mode,power}=canvas.parentElement.dataset;
    if(power){powerIcon(c,power,0,0,48,true);continue}
    if(mode==='challenge'){questIcon(c);continue}
    if(mode==='classic'){
      block(c,7,26,1);block(c,23,26,1);block(c,39,26,2);block(c,39,10,2);block(c,23,10,0);
      sparkle(c,10,10,3);sparkle(c,56,22,2);
    }else{
      powerIcon(c,'bolt',0,0,25);powerIcon(c,'repair',39,22,24);
      powerIcon(c,'bomb',10,7,37);sparkle(c,53,8,3);
    }
  }
}
function drawArea(c,g,land,grid,motion){
  const a=g.area(land),color=powerColors[g.power];
  c.save();c.lineWidth=Math.max(1,grid);c.strokeStyle=color;
  if(a.holes){
    c.globalAlpha=motion?.8+.2*Math.sin(performance.now()/125):1;
    for(const [x,y] of a.holes)c.strokeRect(x*16+2,y*16+2,12,12);
  }else if(a.h){
    if(g.power==='bomb')c.setLineDash([6,4]);
    c.strokeRect(a.x*16+2,a.y*16+2,a.w*16-4,a.h*16-4);
  }
  c.restore();
}
function drawStrike(c,g,motion){
  const {x,y}=g.p,k=g.power,a=g.area(y);
  const f=motion?1-g.delay/strikeTime:.65,t=Math.min(1,f*1.6);
  const cx=x*16+8,cy=y*16+8,color=powerColors[k];
  c.save();
  c.globalAlpha=Math.min(1,(1-f)*3);
  if(k==='bomb'){
    const r=Math.round((g.rules.radius+.5)*16*t);
    rect(c,cx-r,cy-r,r*2,r*2,'#ff6c3644');
    for(let i=0;i<24;i++){
      const angle=i*Math.PI/12;
      rect(c,Math.round(cx+Math.cos(angle)*r)-3,Math.round(cy+Math.sin(angle)*r)-3,6,6,i%2?color:'#ffed89');
    }
    sparkle(c,cx,cy,Math.round(14*(1-f)));
  }else if(k==='bolt'){
    for(let i=0;i<a.w;i++){
      const mid=(a.x+i)*16+8;
      rect(c,mid-8,cy,16,a.h*16*t,'#44caff66');
      for(let j=0;j<(a.h*16+8)*t;j+=4){
        const off=Math.round(5*Math.sin(j*.24+f*18));
        rect(c,mid+off-4,cy+j,8,5,color);rect(c,mid+off-2,cy+j,4,4,'#ffffff');
      }
    }
  }else if(k==='laser'){
    const start=cx*(1-t),w=g.width*16*t;
    rect(c,start,cy-7,w,14,'#ff164fb0');rect(c,start,cy-4,w,8,color);rect(c,start,cy-2,w,4,'#fff8bf');
    sparkle(c,Math.floor(start),cy,6);sparkle(c,Math.floor(start+w),cy,6);
  }else{
    for(const [i,j] of a.holes){
      const px=Math.round(cx+(i-x)*16*t),py=Math.round(cy+(j-y)*16*t);
      rect(c,px-6,py-6,12,12,color);sparkle(c,px,py,5);
    }
    sparkle(c,cx,cy,5);
  }
  c.restore();
}
