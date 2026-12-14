// Fixed-queue puzzles run through the same collision, power and line rules as a normal game.
const puzzleBase=typeof module==='undefined'?{FunGame,FORMS,BOARDS,rotate,powers}:
  {...require('./engine'),...require('./fun')};
const JEWEL=8;
const chapterNames=['湖畔晨光','星光魔法','黄昏谜境'];
const chapterCosts=[0,12,15];
const stepMs=10;
const countCells=board=>board.reduce((sum,row)=>sum+row.filter(Boolean).length,0);
const countGems=board=>board.reduce((sum,row)=>sum+row.filter(n=>n===JEWEL).length,0);
const isPower=piece=>typeof piece==='string';
const turnCells=(id,r)=>{
  let cells=puzzleBase.FORMS[id];
  for(let i=0;i<r;i++)cells=puzzleBase.rotate(cells,1);
  return cells;
};
function initialBoard(stage){
  const {width,height}=puzzleBase.BOARDS[stage.size];
  const rows=stage.layout.map(row=>[...row].map(c=>c==='.'?0:+c));
  return Array.from({length:height-rows.length},()=>Array(width).fill(0)).concat(rows);
}
function validStage(s){
  if(!s||![0,1].includes(s.size)||!Array.isArray(s.queue)||!s.queue.length||s.queue.length>8||
     !s.queue.every(id=>puzzleBase.powers.includes(id)||Number.isInteger(id)&&!!puzzleBase.FORMS[id]))return false;
  const {width,height}=puzzleBase.BOARDS[s.size];
  const testRule=(rule,optional)=>Array.isArray(rule)&&rule.length===2&&
    ['lines','together','chain','remain','gems',...(optional?['steps','seconds']:[])].includes(rule[0])&&
    Number.isInteger(rule[1])&&rule[1]>=(rule[0]==='remain'?0:1)&&rule[1]<=600;
  if(!testRule(s.goal,false)||!testRule(s.bonus,true)||
     !Number.isInteger(s.limit)||s.limit<0||s.limit>600)return false;
  if(!Array.isArray(s.layout)||s.layout.length>height-3||
     !s.layout.every(row=>typeof row==='string'&&row.length===width&&/^[.0-8]+$/.test(row)&&/[.0]/.test(row)))return false;
  const board=initialBoard(s);
  return [s.goal,s.bonus].every(([k,n])=>k==='remain'?countCells(board)>n:k!=='gems'||countGems(board)>=n);
}
function ruleLabel([kind,n]){
  switch(kind){
    case 'lines':return '消除 '+n+' 行';
    case 'together':return '同时消 '+n+' 行';
    case 'chain':return '连锁 '+n+' 轮';
    case 'remain':return n?'最多剩 '+n+' 格':'清空棋盘';
    case 'gems':return '收集 '+n+' 颗晶石';
    case 'steps':return n+' 步内完成';
    case 'seconds':return n+' 秒内完成';
  }
}
function isBetter(result,best){
  return !best||result.stars>best.stars||
    (result.stars===best.stars&&(result.steps<best.steps||
      (result.steps===best.steps&&result.ms<best.ms)));
}
function chapterStars(records,chapter){
  let n=0;
  for(let i=1;i<=10;i++)n+=records[chapter*10+i]?.best?.stars||0;
  return n;
}
function openChapter(records,chapter){
  return chapter===0||(chapter>0&&chapter<3&&openChapter(records,chapter-1)&&
    chapterStars(records,chapter-1)>=chapterCosts[chapter]);
}

class ChallengeGame extends puzzleBase.FunGame{
  deal(){} // No random bag. The constructor supplies the first puzzle piece.
  constructor(stage,emit=()=>{},save=null){
    if(!validStage(stage))throw Error('无效关卡');
    super(()=>{},null,stage.size);
    this.stage=stage;
    this.assisted=false;
    this.ms=0;
    this.resetBoard();
    if(save)this.resume(JSON.parse(save));
    this.emit=emit;
  }
  resetBoard(){
    this.board=initialBoard(this.stage);
    this.totalGems=countGems(this.board);
    this.over=false;this.outcome='';this.moves=[];
    this.lines=this.combo=this.score=this.bestChain=this.together=0;
    this.clearing=[];
    this.pick();
  }
  get turn(){return this.moves.length}
  get remaining(){return this.stage.queue.length-this.turn}
  get secondsLeft(){return Math.max(0,Math.ceil(this.stage.limit-this.ms/1000))}
  get stars(){return this.outcome==='won'?1+(this.meets(this.stage.bonus)?(this.assisted?1:2):0):0}
  get result(){return {stars:this.stars,steps:this.turn,ms:Math.round(this.ms)}}
  get canUndo(){return this.turn>0&&(!this.busy||this.outcome==='lost')}
  value(kind){
    switch(kind){
      case 'lines':return this.lines;
      case 'chain':return this.bestChain;
      case 'together':return this.together;
      case 'remain':return countCells(this.board);
      case 'gems':return this.totalGems-countGems(this.board);
      case 'steps':return this.turn;
      case 'seconds':return Math.ceil(this.ms/1000);
    }
  }
  meets([kind,n]){
    const v=this.value(kind);
    return ['remain','seconds','steps'].includes(kind)?v<=n:v>=n;
  }
  cast(){return false}
  pick(){
    const item=this.stage.queue[this.turn],next=this.stage.queue[this.turn+1];
    this.phase=null;this.chain=this.energy=0;this.falling=[];this.guide=null;
    this.power=isPower(item)?item:null;
    this.nextPower=isPower(next)?next:null;
    this.next=this.nextPower?5:next;
    this.fromSkill=false;
    const id=this.power?5:item,cells=puzzleBase.FORMS[id];
    this.p={id,cells,x:Math.floor((this.width-1-Math.max(...cells.map(([x])=>x)))/2),y:0};
    this.angle=this.fall=this.lock=this.resets=this.ticks=this.remainder=0;
  }
  // Called by the base engines only after the complete move, including every chain.
  spawn(){
    this.bestChain=Math.max(this.bestChain,this.chain);
    this.falling=[];this.phase=null;
    if(this.meets(this.stage.goal))return this.finish('won');
    if(!this.remaining)return this.finish('lost');
    this.pick();
    if(!this.fits(this.p))this.finish('lost');
  }
  finish(outcome){
    this.over=true;this.outcome=outcome;this.guide=null;
    this.emit('end');
  }
  finishClear(){
    this.together=Math.max(this.together,this.clearing.length);
    super.finishClear();
  }
  pose(){return [this.p.x,this.angle,this.p.y]}
  setPose(pose){
    if(!Array.isArray(pose)||pose.length!==3||!pose.every(Number.isInteger))throw Error('无效方块');
    const [x,r,y]=pose;
    if(r<0||r>3||x<0||y<0||x>=this.width||y>=this.height)throw Error('坐标超界');
    const p={id:this.p.id,cells:turnCells(this.p.id,r),x,y};
    if(!this.fits(p))throw Error('方块重叠');
    this.p=p;this.angle=r;
  }
  act(action){
    if(this.busy||action==='star')return false;
    if(action==='center'){
      const guide=this.guide;
      this.pick();this.guide=guide;
      this.emit('save');
      return true;
    }
    if(action==='drop'){
      this.moves.push(this.pose());
      this.guide=null;
    }
    const done=super.act(action);
    if(done&&(action==='cw'||action==='ccw'))this.angle=(this.angle+(action==='cw'?1:3))%4;
    return done;
  }
  tick(dt){
    if(this.over||!Number.isFinite(dt)||dt<=0)return;
    if(this.busy){
      // Fixed physics steps let a short saved replay resume between two falling rows.
      this.remainder+=Math.min(100,dt);
      while(this.busy&&!this.over&&this.remainder>=stepMs){
        this.remainder-=stepMs;this.ticks++;
        super.tick(stepMs);
      }
      return;
    }
    // No automatic fall or lock. The timer only runs while the player can act.
    this.ms+=dt;
    if(this.stage.limit&&this.ms>=this.stage.limit*1000)this.finish('timeout');
  }
  // Replay complete moves through the engine, skipping only the visual delays.
  settleNow(){
    let n=0;
    while(this.busy&&!this.over){
      if(++n>this.height*3+5)throw Error('结算超时');
      super.tick(10000);
    }
  }
  replay(poses){
    for(const pose of poses){
      if(this.over)throw Error('关卡已经结束');
      this.setPose(pose);this.act('drop');this.settleNow();
    }
  }
  undo(to=this.turn-1){
    if(!this.canUndo||!Number.isInteger(to)||to<0||to>=this.turn)return false;
    const keep=this.moves.slice(0,to),emit=this.emit;
    this.emit=()=>{};
    try{this.resetBoard();this.replay(keep)}
    finally{this.emit=emit}
    this.assisted=true;
    this.emit('save');
    return true;
  }
  snapshot(){
    if(this.over)return null;
    return JSON.stringify({v:1,id:this.stage.id,moves:this.moves,ms:this.ms,assisted:this.assisted,
      pose:this.busy?null:this.pose(),ticks:this.ticks,remainder:this.remainder,guide:!!this.guide});
  }
  resume(s){
    if(!s||s.v!==1||s.id!==this.stage.id||!Array.isArray(s.moves)||s.moves.length>this.stage.queue.length||
      typeof s.assisted!=='boolean'||!Number.isFinite(s.ms)||s.ms<0||s.ms>Number.MAX_SAFE_INTEGER||
      this.stage.limit&&s.ms>=this.stage.limit*1000)throw Error('关卡存档无效');
    if(s.pose===null){
      if(!s.moves.length||!Number.isInteger(s.ticks)||s.ticks<0||s.ticks>1500||
          !Number.isFinite(s.remainder)||s.remainder<0||s.remainder>=stepMs)throw Error('动画存档无效');
      this.replay(s.moves.slice(0,-1));
      if(this.over)throw Error('多余的落子');
      this.setPose(s.moves.at(-1));this.act('drop');
      for(let i=0;i<s.ticks&&this.busy&&!this.over;i++)this.tick(stepMs);
      if(!this.busy||this.over||this.ticks!==s.ticks)throw Error('结算存档无效');
      this.remainder=s.remainder;
    }else{
      this.replay(s.moves);
      if(this.over)throw Error('结算已结束');
      this.setPose(s.pose);
      if(s.guide&&s.assisted)this.guide=this.suggestion();
    }
    this.ms=s.ms;this.assisted=s.assisted;
  }
  // Compare actual board states, so interchangeable placements do not waste an undo.
  suggestion(){
    if(!this.stage.solution?.length)return null;
    const played=new ChallengeGame(this.stage),ref=new ChallengeGame(this.stage);
    let advice=null;
    const key=g=>g.board.map(row=>row.map(v=>v===JEWEL?'*':v?'x':'.').join('')).join('/')+
      ':'+g.lines+':'+g.bestChain+':'+g.together;
    for(let i=0;i<this.stage.solution.length&&i<=this.turn;i++){
      const [column,rotation=0]=this.stage.solution[i];
      const pose=[column-1,rotation,0];
      ref.setPose(pose);
      if(key(played)===key(ref)){
        const y=ref.landing();
        advice={from:i,column,rotation,cells:ref.p.cells.map(([a,b])=>[ref.p.x+a,y+b])};
      }
      if(i===this.turn)break;
      ref.replay([pose]);played.replay([this.moves[i]]);
    }
    return advice;
  }
  useHint(){
    if(this.busy&&!this.canUndo)return false;
    const advice=this.suggestion();
    if(!advice)return false;
    if(advice.from<this.turn&&!this.undo(advice.from))return false;
    this.pick();
    this.assisted=true;this.guide=advice;
    this.emit('save');
    return true;
  }
}
if(typeof module!=='undefined')module.exports={
  ChallengeGame,initialBoard,turnCells,ruleLabel,validStage,chapterNames,chapterCosts,chapterStars,
  openChapter,isBetter,JEWEL
};
