const test=require('node:test');
const assert=require('node:assert/strict');
const {
  blankDraft,workshopStage,checkDraft,draftIssue,draftOf,paintTile,routeTo,
  checkedSolution,checksum,packBytes,makeCode,readCode
}=require('../workshop/rules');
const {folio,dayNumber,dayStamp,dayPuzzle}=require('../design/almanac');
const {ChallengeGame}=require('../src/challenge');
const {stages}=require('../src/levels');

test('paint on both board sizes, protect spawn rows, trim blank rows, serialize plain data only',()=>{
  for(const size of [0,1]){
    const d=blankDraft(size),h=size?22:14;
    assert.ok(checkDraft(d));
    assert.equal(paintTile(d,0,2,1),false);
    assert.equal(paintTile(d,0,h,2),false);
    assert.equal(paintTile(d,0,3,8),true);
    assert.equal(paintTile(d,0,3,8),false);
    assert.equal(d.layout.length,h-3);
    assert.equal(paintTile(d,1,h-1,4),true);
    assert.equal(paintTile(d,0,3,0),true);
    assert.equal(d.layout.length,1);
    assert.equal(d.layout[0][1],'4');
    assert.deepEqual(draftOf({...d,title:'something',personal:'private'}),d);
    assert.ok(paintTile(d,1,h-1,0));
    assert.deepEqual(d.layout,[]);
  }
});

test('reject incomplete, illegal and obviously impossible drafts before starting a test run',()=>{
  const base=blankDraft(0);
  for(const bad of [
    null,[],{},base,{...base,size:2},{...base,queue:[]},{...base,queue:Array(9).fill(1)},
    {...base,layout:['........']},{...base,layout:['this']},{...base,layout:['.9......']},
    {...base,queue:['ice']},{...base,layout:['12345678']},{...base,goal:['gems',1]},
    {...base,goal:['remain',0]},{...base,goal:['chain',0]},{...base,goal:['lines',Infinity]},
    {...base,goal:['chain',1],layout:['1111111.']},{...base,goal:['time',10]}
  ])assert.ok(draftIssue(bad));
  for(const item of folio)assert.equal(draftIssue(item.draft),'');
});

test('editor pinpoints full rows, counts missing cells and distinguishes repair from collapse',()=>{
  const d=blankDraft(0);
  d.layout=['12345678','........','11111111','......8.'];
  assert.match(draftIssue(d),/倒数第 2 行/);
  d.layout[2]='1111111.';
  assert.match(draftIssue(d),/倒数第 4 行/);
  d.layout=['......8.'];
  d.goal=['gems',4];
  assert.match(draftIssue(d),/3 颗/);
  d.goal=['lines',1];
  assert.match(draftIssue(d),/6 格/);
  d.goal=['chain',2];d.layout=['1111111.','1111111.'];d.queue=['repair',0];
  assert.match(draftIssue(d),/炸弹/);
  d.goal[1]=1;
  assert.equal(draftIssue(d),'');
  d.goal[1]=2;d.queue.push('laser');
  assert.equal(draftIssue(d),'');
});

test('canonical codes round-trip every official puzzle with a reachable proof',()=>{
  for(const stage of stages){
    const d=draftOf(stage),moves=stage.solution.map(([x,r=0])=>[x-1,r,0]);
    const code=makeCode(d,moves);
    assert.match(code,/^MB1-[A-Za-z0-9_-]{12,192}$/);
    const decoded=readCode(' \n'+code+' ');
    assert.deepEqual(decoded.draft,d);
    assert.deepEqual(decoded.moves,moves);
    assert.equal(makeCode(decoded.draft,decoded.moves),code);
    const g=new ChallengeGame(workshopStage(d));
    for(const path of decoded.actions){
      for(const a of path)assert.ok(g.act(a));
      g.settleNow();
    }
    assert.equal(g.outcome,'won');
  }
});

test('check every day and mirrored proof, preserve the same date and puzzle for each player',()=>{
  assert.equal(dayStamp(dayNumber(new Date(2024,1,29,22))), '2024-02-29');
  assert.equal(dayNumber(new Date(2026,2,9,1))-dayNumber(new Date(2026,2,8,23)),1);
  const names=new Set();
  for(let i=0;i<366;i++){
    const {draft,moves,name}=dayPuzzle(20500+i);
    names.add(name);
    assert.ok(checkedSolution(draft,moves));
    assert.deepEqual(dayPuzzle(20500+i).draft,draft);
    assert.equal(dayPuzzle(20528+i).name,name);
  }
  assert.equal(names.size,28);
});

test('the verifier rejects paths that teleport underneath a closed roof',()=>{
  const d={...blankDraft(0),layout:['.5555555','7.777777','.7111111' ]};
  const g=new ChallengeGame(workshopStage(d));
  const bad=[1,0,12];
  assert.ok(g.fits({...g.p,x:1,y:12}));
  assert.equal(routeTo(g,bad),null);
  assert.throws(()=>makeCode(d,[bad]),/到不了/);
  assert.throws(()=>readCode(packBytes([35,1,1,5,5,85,85,85,112,119,119,119,7,17,17,17,1,1,12])),/到不了/);
});

test('a sideways slide under an open ledge can be shared and replayed',()=>{
  const d={...blankDraft(0),layout:['.3333333','..333333','1.777777']};
  const moves=[[1,0,12]];
  const {actions}=readCode(makeCode(d,moves));
  assert.ok(actions.flat().includes('soft'));
  assert.equal(actions.flat().at(-2),'right');
});

test('CRC-16, malformed data with valid checksums and forged proofs',()=>{
  assert.equal(checksum(Buffer.from('123456789')),0x29b1);
  const {draft,moves}=folio[0];
  const code=makeCode(draft,moves);
  for(let i=0;i<code.length;i++){
    const wrong=code.slice(0,i)+(code[i]==='B'?'A':'B')+code.slice(i+1);
    assert.throws(()=>readCode(wrong));
  }
  const good=[33,1,1,5,17,17,17,16,1,7,0];
  assert.equal(readCode(packBytes(good)).draft.layout[0],'1111111.');
  for(const malformed of [undefined,'','MB2-FFF',code.repeat(30),'MB1-<html>',code+'=',
    packBytes([...good,1]),packBytes(good.slice(0,-1)),...[0,1,2,3,4,8,9,10].map(i=>{
      const data=good.slice();data[i]=255;return packBytes(data)
    }),packBytes([...good.slice(0,-2),6,0])]){
    assert.throws(()=>readCode(malformed));
  }
  assert.throws(()=>makeCode(draft,[]));
  assert.throws(()=>makeCode(draft,[moves[0]]));
});
