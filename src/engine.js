const STANDARD_WIDTH=12;
const STANDARD_RATE=1.25; // Relative to the pre-V1.5 gravity curve.
// Persistent slot IDs never change with the menu order. Slot 1 belongs to the retired 10×18.
const BOARDS=[
  {slot:0,name:'迷你',width:8,height:14},
  {slot:2,name:'标准',width:STANDARD_WIDTH,height:22},
  {slot:3,name:'超阶',width:20,height:36},
  {slot:4,name:'你确定?',width:50,height:90}
];
const boardIndex=slot=>BOARDS.findIndex(b=>b.slot===slot);
const RATES=[.75,1,2.5,5,10];
const SPEED=[1000,900,800,700,600,500,400,300,200,150];
// Coordinates are local to the top-left of the piece's bounding box.
const FORMS=[
  [[0,0],[1,0],[1,1]],                // peach elbow
  [[0,0],[1,0],[2,0]],                // turquoise
  [[0,0],[1,0]],                      // blue
  [[1,0],[0,1],[1,1],[2,1],[1,2]],   // orchid
  [[0,0],[2,0],[0,1],[1,1],[2,1]],   // coral
  [[0,0]],                            // star
  [[0,0],[0,1],[1,1]]                 // green elbow
];
const BAG=[0,0,6,6,1,1,1,2,2,3,4,5];

const widthOf=cells=>1+Math.max(...cells.map(([x])=>x));
const heightOf=cells=>1+Math.max(...cells.map(([,y])=>y));
function rotate(cells,dir){
  const w=widthOf(cells),h=heightOf(cells);
  return cells.map(([x,y])=>dir>0?[h-1-y,x]:[y,w-1-x]);
}
function validPiece(p){
  if(!p || !FORMS[p.id] || !Number.isInteger(p.x) || !Number.isInteger(p.y))return false;
  let cells=FORMS[p.id];
  for(let i=0;i<4;i++){
    if(JSON.stringify(p.cells)===JSON.stringify(cells))return true;
    cells=rotate(cells,1);
  }
  return false;
}

class LakeGame{
  constructor(emit=()=>{},save=null,size=1){
    this.emit=emit;
    const data=save?JSON.parse(save):null;
    this.size=data?(data.version===1?0:boardIndex(data.size)):size;
    if(!Number.isInteger(this.size)||!BOARDS[this.size])throw Error('棋盘规格无效');
    const {width,height}=BOARDS[this.size];
    this.width=width;this.height=height;
    this.board=Array.from({length:height},()=>Array(width).fill(0));
    this.bag=[];
    this.score=this.lines=this.combo=this.energy=0;
    this.clearing=[];
    this.over=false;
    if(data)this.restore(data);
    else this.deal();
  }
  deal(){
    this.next=this.draw();
    this.spawn();
  }
  draw(){
    if(!this.bag.length){
      this.bag=BAG.slice();
      for(let i=this.bag.length-1;i;i--){
        const j=Math.floor(Math.random()*(i+1));
        [this.bag[i],this.bag[j]]=[this.bag[j],this.bag[i]];
      }
    }
    return this.bag.pop();
  }
  get level(){return Math.min(SPEED.length,1+Math.floor(this.lines/10))}
  get capacity(){return 4}
  get busy(){return this.over || !!this.clearing.length}
  spawn(){
    const id=this.next,cells=FORMS[id];
    this.next=this.draw();
    this.p={id,cells,x:Math.floor((this.width-widthOf(cells))/2),y:0};
    this.fall=this.lock=this.resets=0;
    if(!this.fits(this.p)){
      this.over=true;
      this.emit('end');
    }
  }
  fits({cells,x,y}){
    return cells.every(([i,j])=>this.board[y+j]?.[x+i]===0);
  }
  down(){return this.fits({...this.p,y:this.p.y+1})}
  landing(){
    let y=this.p.y;
    while(this.fits({...this.p,y:y+1}))y++;
    return y;
  }
  reposition(p){
    if(!this.fits(p))return false;
    if(!this.down() && this.resets<10){
      this.lock=0;
      this.resets++;
    }
    this.p=p;
    return true;
  }
  act(action){
    if(this.busy)return false;
    const p=this.p;
    switch(action){
      case 'left':case 'right':
        if(!this.reposition({...p,x:p.x+(action==='right'?1:-1)}))return false;
        break;
      case 'cw':case 'ccw':{
        if(p.id===5 || p.id===3)return false;
        const cells=rotate(p.cells,action==='cw'?1:-1);
        const offset=Math.floor(widthOf(p.cells)/2)-Math.floor(widthOf(cells)/2);
        const kicks=[[0,0],[-1,0],[1,0],[0,-1],[-2,0],[2,0],[-1,-1],[1,-1],[0,-2]];
        if(!kicks.some(([dx,dy])=>this.reposition({...p,cells,x:p.x+offset+dx,y:p.y+dy})))return false;
        break;
      }
      case 'star':{
        if(p.id===5 || this.energy!==4)return false;
        // Only transform into a square already occupied by the piece.
        const sorted=p.cells.slice().sort(([a,b],[c,d])=>d-b||Math.abs(a-1)-Math.abs(c-1));
        const [x,y]=sorted[0];
        this.p={id:5,cells:FORMS[5],x:p.x+x,y:p.y+y};
        this.energy=this.fall=this.lock=0;
        break;
      }
      case 'soft':
        if(!this.down())return false;
        p.y++;
        this.score++;
        this.fall=0;
        break;
      case 'drop':{
        const y=this.landing();
        this.score+=2*(y-p.y);
        this.emit('trail',{p,y});
        p.y=y;
        this.place();
        return true;
      }
      default:return false;
    }
    this.emit(action);
    return true;
  }
  place(){
    const {x,y,cells,id}=this.p;
    for(const [a,b] of cells)this.board[y+b][x+a]=id+1;
    this.emit('place',this.p);
    this.clearing=this.board.flatMap((row,i)=>row.every(Boolean)?[i]:[]);
    if(this.clearing.length){
      this.delay=250;
      this.emit('flash',this.clearing);
    }else{
      this.combo=0;
      this.spawn();
      if(!this.over)this.emit('save');
    }
  }
  finishClear(){
    const rows=this.clearing, count=rows.length;
    if(!count)return;
    const level=this.level, bonus=[0,100,300,600][count]*level+50*this.combo;
    const charged=this.energy<this.capacity && this.energy+count>=this.capacity;
    this.energy=Math.min(this.capacity,this.energy+count);
    this.combo++;
    this.lines+=count;
    this.score+=bonus;
    this.board=this.board.filter((_,i)=>!rows.includes(i));
    while(this.board.length<this.height)this.board.unshift(Array(this.width).fill(0));
    this.clearing=[];
    this.emit('clear',{bonus,count,charged,level:this.level>level});
    this.spawn();
    if(!this.over)this.emit('save');
  }
  tick(dt,gear=2){
    if(this.over)return;
    if(this.clearing.length){
      this.delay-=dt;
      if(this.delay<=0)this.finishClear();
      return;
    }
    if(this.down()){
      // Accumulate base-speed milliseconds so switching gear keeps the current fraction.
      this.fall+=dt*(RATES[gear-1]??1)*STANDARD_RATE*this.width/STANDARD_WIDTH;
      const period=SPEED[this.level-1];
      while(this.fall>=period && this.down()){
        this.fall-=period;
        this.p.y++;
      }
      // Never bank blocked steps for later when sliding off a ledge.
      if(this.fall>=period)this.fall=0;
    }else{
      this.lock+=dt;
      if(this.lock>=500)this.place();
    }
  }
  snapshot(){return JSON.stringify(this.saveData())}
  saveData(){
    const {board,bag,next,p,score,lines,combo,energy,resets,fall,lock,clearing,delay}=this;
    return {version:2,size:BOARDS[this.size].slot,board,bag,next,p,score,lines,combo,energy,resets,fall,lock,clearing,delay};
  }
  restore(s){
    const bounded=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
    if(![1,2].includes(s.version) || s.board.length!==this.height ||
       !s.board.every(r=>r.length===this.width&&r.every(i=>bounded(i,FORMS.length))) ||
       !Array.isArray(s.bag)||s.bag.length>BAG.length ||
       ![...s.bag,s.next].every(i=>bounded(i,FORMS.length-1)) ||
       !validPiece(s.p) || !bounded(s.energy,this.capacity) || !bounded(s.resets,10) ||
       ![s.score,s.lines,s.combo].every(n=>bounded(n,Number.MAX_SAFE_INTEGER))||
       ![s.fall,s.lock].every(n=>Number.isFinite(n)&&n>=0&&n<=1000))throw Error('存档损坏');
    for(const k of ['board','bag','next','p','score','lines','combo','energy','resets','fall','lock'])this[k]=s[k];
    this.clearing=this.board.flatMap((row,i)=>row.every(Boolean)?[i]:[]);
    this.checkPosition(s);
  }
  checkPosition(s){
    if(this.clearing.length){
      if(this.clearing.length>3||JSON.stringify(this.clearing)!==JSON.stringify(s.clearing)||
         !s.p.cells.every(([x,y])=>this.board[s.p.y+y]?.[s.p.x+x]===s.p.id+1))throw Error('消行无效');
      this.delay=250;
    }else if(!this.fits(this.p))throw Error('位置无效');
  }
}
if(typeof module!=='undefined')module.exports={LakeGame,FORMS,BAG,BOARDS,RATES,SPEED,rotate};
