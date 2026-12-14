// Two weeks of short original puzzles, followed by two weeks of mirrored layouts.
// No random server seed, sign-in, player identifiers or network clock.
const calendarBase=typeof module==='undefined'?
  {draftOf,turnCells,BOARDS}:
  {...require('./workshop'),...require('../src/engine'),...require('../src/challenge')};
function puzzle(name,layout,queue,answer,goal=['remain',0]){
  const draft={size:layout[0].length===8?0:1,layout,queue,goal};
  return {name,draft,moves:answer.map(([x,r=0])=>[x-1,r,0])};
}
const folio=[
  puzzle('心愿湖',[
    '.55..55.','185..581','151..151','.8.44.8.','..1551..','...22...'
  ],['bolt','bolt'],[[2],[7]],['gems',4]),
  puzzle('浅水湾',[
    '445.2277','344.52..','4455227.'
  ],[2,5,2],[[4,1],[7],[8,1]]),
  puzzle('修船日',[
    '4..211..','277143.2','4..21222'
  ],['repair',5],[[3],[7]],['lines',2]),
  puzzle('屋檐下',[
    '34......','45.2.771','44552.7.'
  ],[4,0,2],[[3,2],[6,3],[8,1]]),
  puzzle('两阵雨',[
    '..12....','........','..33....','.2....4.','77..1544','34..2277'
  ],['laser'],[[1]],['chain',2]),
  puzzle('游船归来',[
    '7......4','2771...4','7113...5','1133.455'
  ],[3,1,2,1],[[5],[2],[7,1],[5,1]]),
  puzzle('山间小路',[
    '44.....7','45..2.71','3445....','4455.27.'
  ],[4,5,2,0,6],[[4,2],[7],[3,1],[5,3],[7,2]]),
  puzzle('三盏灯',[
    '1.8.8.5.','..787...','...1....','..123...','..222...'
  ],['bomb'],[[4]],['gems',3]),
  puzzle('纸风车',[
    '..5.2277','3.4.5...','445.2.7.'
  ],[6,1,0,2],[[1,2],[4,1],[6,3],[8,1]]),
  puzzle('远处的帆',[
    '..777...','...4....','241...43','115..114','744..477'
  ],['laser',2,2],[[1],[4]],['lines',2]),
  puzzle('蝴蝶谷',[
    '44...277','45...771','344.....','445.2..7'
  ],[1,4,6,0],[[4,1],[3,2],[5,2],[7,3]]),
  puzzle('月落潮生',[
    '34......','45...7..','11...4.5','445.2.7.'
  ],[0,3,4,2,6],[[7,3],[3],[3,2],[6,1],[7,2]]),
  puzzle('洞中回响',[
    '3..5....','4..2..71','4..5.2..','4552277.'
  ],[0,2,1,0,2,1],[[2,1],[6,1],[5,1],[2,3],[7,1],[8,1]]),
  puzzle('星光满舷',[
    '.........133','771...445522','7113.4455227','344.52...113','.5.22.7.1334'
  ],[3,1,2,4,0,6],[[4],[7],[4,1],[1,2],[8,3],[6,1]])
];
function reflected(id,r){
  if(typeof id==='string')return [1,0];
  const cells=calendarBase.turnCells(id,r),w=1+Math.max(...cells.map(([x])=>x));
  const key=a=>a.map(([x,y])=>x+','+y).sort().join('/');
  const target=key(cells.map(([x,y])=>[w-1-x,y]));
  for(let rot=0;rot<4;rot++){
    if(key(calendarBase.turnCells(id,rot))===target)return [w,rot];
  }
  throw Error('无法镜像方块');
}
function dayNumber(date=new Date()){
  // Build the day from local calendar fields. DST days still count as one day.
  return Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000;
}
function dayStamp(n){
  return new Date(n*86400000).toISOString().slice(0,10);
}
function dayPuzzle(n){
  const index=((n+10)%28+28)%28;
  const source=folio[index%14],mirror=index>=14;
  const draft=calendarBase.draftOf(source.draft);
  const {width}=calendarBase.BOARDS[draft.size];
  const tint=Math.floor(n/28)%5;
  // Keep the gold star and crystal tiles distinct on recoloured days.
  const colors='123457';
  draft.layout=draft.layout.map(row=>{
    const line=row.replace(/[123457]/g,ch=>colors[(colors.indexOf(ch)+tint+6)%6]);
    return mirror?[...line].reverse().join(''):line;
  });
  const moves=source.moves.map(([x,r],i)=>{
    if(!mirror)return [x,r,0];
    const [w,rot]=reflected(draft.queue[i],r);
    return [width-x-w,rot,0];
  });
  return {draft,moves,name:source.name+(mirror?' · 倒影':''),stamp:dayStamp(n)};
}
if(typeof module!=='undefined')module.exports={folio,dayNumber,dayStamp,dayPuzzle};
