// A power is a single cell in flight. It never enters the normal shuffle bag.
const funBase=typeof module==='undefined'?{LakeGame,FORMS}:require('./engine');
const powers=['bomb','bolt','laser','repair'];
const powerNames={bomb:'炸弹',bolt:'雷电',laser:'激光',repair:'修复'};
const powerRules=[
  {goal:6,interval:15,radius:1,columns:1,repairs:2},
  {goal:5,interval:12,radius:1,columns:1,repairs:3},
  {goal:4,interval:10,radius:2,columns:2,repairs:5},
  {goal:3,interval:8,radius:4,columns:3,repairs:10}
];
const strikeTime=330;
function rollPower(previous,streak,random=Math.random()){
  const weights=[4,3,2,1].map((w,i)=>streak>=2&&powers[i]===previous?0:w);
  let pick=random*weights.reduce((a,b)=>a+b);
  return powers.find((_,i)=>(pick-=weights[i])<0);
}

class FunGame extends funBase.LakeGame{
  get rules(){return powerRules[this.size]}
  get capacity(){return this.rules.goal}
  get busy(){return super.busy||!!this.phase}

  spawn(){
    this.phase=null;
    this.power=this.nextPower??null;
    this.fromSkill=false;
    this.chain=0;
    this.lastPower??=null;
    this.streak??=0;
    if(this.power){
      this.progress=0;
      this.target=this.rules.interval;
    }else{
      this.progress=(this.progress??0)+1;
      this.target??=6;
    }
    super.spawn();
  }
  draw(){
    this.nextPower=null;
    if(this.progress && this.progress===this.target){
      const kind=rollPower(this.lastPower,this.streak);
      this.streak=kind===this.lastPower?this.streak+1:1;
      this.lastPower=this.nextPower=kind;
      return 5;
    }
    return super.draw();
  }
  act(action){
    if(action==='star')return false;
    return super.act(action);
  }
  cast(kind){
    if(!powers.includes(kind)||this.busy||this.power||this.energy!==this.capacity)return false;
    // Replace a cell of the current piece so a skill cannot embed itself in the stack.
    const [dx,dy]=this.p.cells.slice().sort(([a,b],[c,d])=>d-b||Math.abs(a-1)-Math.abs(c-1))[0];
    this.p={id:5,cells:funBase.FORMS[5],x:this.p.x+dx,y:this.p.y+dy};
    this.power=kind;this.fromSkill=true;
    this.energy=this.lock=this.fall=0;
    this.emit('cast',kind);
    this.emit('save');
    return true;
  }
  // Previews, animations and the actual effect share one clipped board area.
  area(y=this.landing()){
    const x=this.p.x,{width:w,height:h}=this;
    const {columns,radius:r,repairs}=this.rules;
    switch(this.power){
      case 'bomb':{
        const left=Math.max(0,x-r),top=Math.max(0,y-r);
        return {x:left,y:top,w:Math.min(w,x+r+1)-left,h:Math.min(h,y+r+1)-top};
      }
      case 'bolt':
        return {x:Math.max(0,Math.min(w-columns,x-Math.floor((columns-1)/2))),y:y+1,w:columns,h:h-y-1};
      case 'laser':return {x:0,y,w,h:1};
      case 'repair':{
        const roof=Array(w).fill(h);
        for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(this.board[j][i]&&roof[i]===h)roof[i]=j;
        const order=Array.from({length:w},(_,i)=>i).sort((a,b)=>Math.abs(a-x)-Math.abs(b-x));
        const holes=[];
        for(let j=h-1;j>0;j--)for(const i of order){
          if(j>roof[i]&&!this.board[j][i])holes.push([i,j]);
          if(holes.length===repairs)return {holes};
        }
        return {holes};
      }
    }
  }
  place(){
    if(!this.power)return super.place();
    this.phase='strike';this.delay=strikeTime;
    this.emit('strike',this.power);
    this.emit('save');
  }
  resolve(){
    const a=this.area(this.p.y);
    let count=0;
    if(this.power==='repair'){
      for(const [x,y] of a.holes){this.board[y][x]=7;count++}
      if(!count)this.board[this.p.y][this.p.x]=6;
    }else{
      for(let y=a.y;y<a.y+a.h;y++)for(let x=a.x;x<a.x+a.w;x++){
        if(this.board[y][x]){this.board[y][x]=0;count++}
      }
      // A laser removes its row, but does not award a line or a charge.
      if(this.power==='laser'){
        this.board.splice(a.y,1);
        this.board.unshift(Array(this.width).fill(0));
      }
    }
    const bonus=count*(this.power==='repair'?10:5)*this.level;
    this.score+=bonus;
    this.emit('impact',{kind:this.power,count,bonus});
    this.settle();
  }
  // Move one row at a time so lines formed at different heights can chain.
  gravityStep(){
    let moved=false;
    for(let y=this.height-2;y>=0;y--)for(let x=0;x<this.width;x++){
      if(this.board[y][x]&&!this.board[y+1][x]){
        this.board[y+1][x]=this.board[y][x];this.board[y][x]=0;moved=true;
      }
    }
    return moved;
  }
  settle(){
    this.phase=null;
    this.clearing=this.board.flatMap((row,i)=>row.every(Boolean)?[i]:[]);
    if(this.clearing.length){
      this.delay=250;
      this.emit('flash',this.clearing);
    }else if(this.power!=='repair'){
      this.phase='gravity';this.delay=0;
    }else this.complete();
  }
  finishClear(){
    if(!this.power)return super.finishClear();
    const rows=this.clearing,count=rows.length,level=this.level;
    const multiplier=Math.min(5,1+this.chain*.5);
    // Repair or collapse can complete more than three rows in one wave.
    const points=count<=3?[0,100,300,600][count]:600+300*(count-3);
    const bonus=Math.round((points*level+50*this.combo)*multiplier);
    const before=this.energy;
    if(!this.fromSkill)this.energy=Math.min(this.capacity,this.energy+count);
    this.chain++;
    this.combo++;this.score+=bonus;this.lines+=count;
    this.board=this.board.filter((_,i)=>!rows.includes(i));
    while(this.board.length<this.height)this.board.unshift(Array(this.width).fill(0));
    this.clearing=[];
    this.emit('clear',{bonus,count,level:this.level>level,charged:before<this.capacity&&this.energy===this.capacity,chain:this.chain,multiplier});
    this.settle();
  }
  complete(){
    if(!this.chain)this.combo=0;
    this.spawn();
    if(!this.over)this.emit('save');
  }
  tick(dt,gear=2){
    if(!this.phase||this.over)return super.tick(dt,gear);
    this.delay-=dt;
    if(this.phase==='strike'){
      if(this.delay<=0)this.resolve();
      return;
    }
    while(this.phase==='gravity'&&this.delay<=0){
      const remaining=this.delay;
      if(!this.gravityStep()){this.complete();return}
      this.settle();
      if(this.phase==='gravity')this.delay=remaining+Math.min(44,720/this.height);
    }
  }
  saveData(){
    const {power,nextPower,fromSkill,progress,target,streak,lastPower,chain,phase}=this;
    return {...super.saveData(),version:3,power,nextPower,fromSkill,progress,target,streak,lastPower,chain,phase};
  }
  restore(s){
    const valid=k=>k===null||powers.includes(k);
    const within=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
    if(s.version!==3||!valid(s.power)||!valid(s.nextPower)||!valid(s.lastPower)||
       !within(s.streak,2)||!within(s.chain,this.height)||![6,this.rules.interval].includes(s.target)||
       !within(s.progress,s.target)||!!s.nextPower!==(s.progress===s.target)||
       (s.nextPower&&(s.next!==5||s.nextPower!==s.lastPower))||
       typeof s.fromSkill!=='boolean'||(s.fromSkill&&(!s.power||s.energy!==0))||
       (s.power&&s.p?.id!==5)||![null,'gravity','strike'].includes(s.phase)||
       (s.phase&&!s.power)||(s.phase==='gravity'&&s.power==='repair'))throw Error('奇趣存档无效');
    for(const k of ['power','nextPower','fromSkill','progress','target','streak','lastPower','chain','phase'])this[k]=s[k];
    super.restore({...s,version:2});
  }
  checkPosition(s){
    if(!this.power)super.checkPosition(s);
    else{
      if(this.p.x<0||this.p.x>=this.width||this.p.y<0||this.p.y>=this.height||
         JSON.stringify(this.clearing)!==JSON.stringify(s.clearing)||(this.phase&&this.clearing.length))throw Error('奇趣位置无效');
      if(!this.clearing.length&&this.phase!=='gravity'&&(!this.fits(this.p)||(this.phase==='strike'&&this.down())))throw Error('奇趣落点无效');
    }
    if(this.phase||this.clearing.length){
      const maxDelay=this.clearing.length?250:strikeTime;
      if(!Number.isFinite(s.delay)||s.delay<0||s.delay>maxDelay)throw Error('奇趣计时无效');
      this.delay=s.delay;
    }
  }
}
if(typeof module!=='undefined')module.exports={FunGame,powers,rollPower,powerRules,strikeTime};
