// Two weeks of short original puzzles, followed by two weeks of mirrored layouts.
// No random server seed, sign-in, player identifiers or network clock.
const calendarBase=typeof module==='undefined'?
  {draftOf,turnCells,BOARDS}:
  {...require('../workshop/rules'),...require('../src/engine'),...require('../src/challenge')};
const calendarDeck=typeof module==='undefined'?folio:require('../workshop/templates').folio;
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
  const source=calendarDeck[index%14],mirror=index>=14;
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
if(typeof module!=='undefined')module.exports={folio:calendarDeck,dayNumber,dayStamp,dayPuzzle};
