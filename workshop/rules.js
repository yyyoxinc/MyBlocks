// A draft is plain level data. Only the four fields listed here can travel in a code.
const workshopBase=typeof module==='undefined'?{ChallengeGame,BOARDS,FORMS,powers,powerRules,validStage}:
  {...require('../src/engine'),...require('../src/fun'),...require('../src/challenge')};
const pieceSet=[0,1,2,3,4,5,6,...workshopBase.powers];
const targets=['remain','lines','gems','chain'];
const labels={remain:'清空棋盘',lines:'消行',gems:'收集晶石',chain:'连锁'};
const emptyLine=w=>'.'.repeat(w);
function draftOf(level){
  return {size:level.size,layout:level.layout.slice(),queue:level.queue.slice(),goal:level.goal.slice()};
}
function blankDraft(size){
  return {size,layout:[],queue:[5],goal:['lines',1]};
}
function workshopStage(draft){
  return {...draftOf(draft),id:0,limit:0,bonus:['steps',draft.queue.length]};
}
function checkDraft(d){
  if(!d||![0,1].includes(d.size)||!Array.isArray(d.queue)||d.queue.length>8||!d.queue.every(v=>pieceSet.includes(v))||
     !Array.isArray(d.layout)||!Array.isArray(d.goal)||d.goal.length!==2)return false;
  const {width,height}=workshopBase.BOARDS[d.size], [kind,n]=d.goal;
  return targets.includes(kind)&&Number.isInteger(n)&&(kind==='remain'?n===0:n>=1&&n<=99)&&
    d.layout.length<=height-3&&d.layout.every(row=>typeof row==='string'&&row.length===width&&/^[.1-8]+$/.test(row))&&
    d.layout[0]!==emptyLine(width);
}
function draftIssue(d){
  if(!checkDraft(d))return '关卡格式有误';
  if(!d.queue.length)return '请添加至少一枚方块';
  const full=d.layout.slice().reverse().findIndex(row=>!row.includes('.'));
  if(full>=0)return '倒数第 '+(full+1)+' 行需留空位';
  const [kind,n]=d.goal,board=d.layout.join(''),cells=board.replaceAll('.','').length;
  if(kind==='remain'&&!cells)return '先在棋盘上摆几格';
  const missing=n-(board.split('8').length-1);
  if(kind==='gems'&&missing>0)return '还需摆放 '+missing+' 颗晶石';
  if(kind==='chain'){
    if(!d.queue.some(x=>workshopBase.powers.includes(x)))return '连锁需要特殊方块';
    if(n>1&&d.queue.every(x=>typeof x==='number'||x==='repair'))return '多轮连锁需炸弹、雷电或激光';
  }
  if(kind==='lines'||kind==='chain'){
    const {width}=workshopBase.BOARDS[d.size];
    const repairs=workshopBase.powerRules[d.size].repairs;
    const space=d.queue.reduce((sum,p)=>sum+(workshopBase.FORMS[p]?.length??(p==='repair'?repairs:0)),cells);
    if(n*width>space)return '至少还差 '+(n*width-space)+' 格';
  }
  return workshopBase.validStage(workshopStage(d))?'':'请检查目标和棋盘';
}
function paintTile(d,x,y,tile){
  const {width,height}=workshopBase.BOARDS[d.size];
  if(x<0||x>=width||y<3||y>=height||!Number.isInteger(x)||!Number.isInteger(y)||
     !Number.isInteger(tile)||tile<0||tile>8)return false;
  const k=height-y;
  if(!tile&&d.layout.length<k)return false;
  const empty=emptyLine(width);
  while(d.layout.length<k)d.layout.unshift(empty);
  const i=d.layout.length-k,row=d.layout[i],char=tile?String(tile):'.';
  if(row[x]===char)return false;
  d.layout[i]=row.substring(0,x)+char+row.substring(x+1);
  while(d.layout[0]===empty)d.layout.shift();
  return true;
}

// Check that every pre-drop pose is reachable with ordinary controls. A collision
// check alone would allow a malicious code to teleport a piece into a sealed hole.
function routeTo(g,dest){
  if(!Array.isArray(dest)||dest.length!==3||!dest.every(Number.isInteger)||
     dest[0]<0||dest[0]>=g.width||dest[1]<0||dest[1]>3||dest[2]<0||dest[2]>=g.height)return null;
  const origin=g.pose(),target=dest.join(','),todo=[[origin,[]]],seen=new Set([origin.join(',')]);
  try{
    for(let i=0;i<todo.length;i++){
      const [pose,path]=todo[i];
      if(pose.join(',')===target)return path;
      for(const act of ['left','right','cw','ccw','soft']){
        g.setPose(pose);
        if(!g.act(act))continue;
        const next=g.pose(),key=next.join(',');
        if(!seen.has(key)){
          seen.add(key);todo.push([next,path.concat(act)]);
        }
      }
    }
    return null;
  }finally{g.setPose(origin)}
}
function checkedSolution(d,moves){
  const issue=draftIssue(d);
  if(issue)throw Error(issue);
  if(!Array.isArray(moves)||!moves.length||moves.length>d.queue.length)throw Error('请先完成试玩');
  const game=new workshopBase.ChallengeGame(workshopStage(d)),actions=[];
  for(const pose of moves){
    if(game.over)throw Error('解法包含多余的落子');
    const path=routeTo(game,pose);
    if(!path)throw Error('解法里有到不了的落点');
    for(const act of path)game.act(act);
    game.act('drop');game.settleNow();actions.push(path.concat('drop'));
  }
  if(game.outcome!=='won')throw Error('解法未能通关');
  return actions;
}

// MB1 packs an 8/12-column board at 4 bits per cell, plus the queue and a
// verified solution. CRC-16 catches copying errors. It is not a signature.
function checksum(bytes){
  let value=0xffff;
  for(const b of bytes){
    value^=b<<8;
    for(let i=0;i<8;i++)value=((value<<1)^((value&0x8000)?0x1021:0))&0xffff;
  }
  return value;
}
function packBytes(bytes){
  const check=checksum(bytes);
  const b64=btoa(String.fromCharCode(...bytes,check>>8,check&255));
  return 'MB1-'+b64.replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
function makeCode(d,moves){
  checkedSolution(d,moves);
  const header=(d.size<<7)|(targets.indexOf(d.goal[0])<<5)|d.layout.length;
  const bytes=[header,d.goal[1],d.queue.length,...d.queue.map(p=>pieceSet.indexOf(p))];
  for(const row of d.layout){
    for(let i=0;i<row.length;i+=2)bytes.push((Number(row[i])<<4)|(Number(row[i+1])||0));
  }
  bytes.push(moves.length);
  for(const [x,r,y] of moves)bytes.push(x|(r<<4),y);
  return packBytes(bytes);
}
function readCode(input){
  if(typeof input!=='string'||input.length>280)throw Error('分享码过长或为空');
  const code=input.replace(/\s/g,'');
  if(!/^MB1-[\w-]{12,192}$/.test(code))throw Error('请输入 MB1- 开头的完整分享码');
  let bytes;
  try{bytes=Array.from(atob(code.slice(4).replaceAll('-','+').replaceAll('_','/')),s=>s.charCodeAt(0))}
  catch{throw Error('分享码格式不完整')}
  const body=bytes.slice(0,-2);
  if(packBytes(body)!==code)throw Error('分享码校验失败，请重新复制');
  let i=0;
  function take(){
    if(i>=body.length)throw Error('分享码数据不完整');
    return body[i++];
  }
  const header=take(),size=header>>7,n=header&31,goal=[targets[header>>5&3],take()];
  const {width,height}=workshopBase.BOARDS[size];
  const steps=take(),layout=[],queue=[],moves=[];
  if(!steps||steps>8||n>height-3)throw Error('关卡尺寸或步数超出限制');
  for(let j=0;j<steps;j++)queue.push(pieceSet[take()]);
  for(let j=0;j<n;j++){
    let row='';
    for(let x=0;x<width;x+=2){
      const pair=take(),a=pair>>4,b=pair&15;
      if(a>8||b>8)throw Error('含有未知方格');
      row+=(a||'.').toString()+(b||'.').toString();
    }
    layout.push(row);
  }
  const count=take();
  if(count<1||count>steps)throw Error('无效的解法长度');
  for(let m=0;m<count;m++){
    const pose=take();
    moves.push([pose&15,pose>>4,take()]);
  }
  if(i!==body.length)throw Error('分享码有多余内容');
  const draft={size,layout,queue,goal},actions=checkedSolution(draft,moves);
  return {draft,code,moves,actions,stamp:checksum(body).toString(16).toUpperCase().padStart(4,'0')};
}

if(typeof module!=='undefined')module.exports={pieceSet,targets,blankDraft,workshopStage,draftOf,checkDraft,
  draftIssue,paintTile,routeTo,checkedSolution,checksum,packBytes,makeCode,readCode};
