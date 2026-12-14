const test=require('node:test');
const assert=require('node:assert/strict');
const {stages}=require('../src/levels');
const {ChallengeGame,chapterStars,chapterCosts,openChapter,isBetter,validStage}=require('../src/challenge');

const gameFor=(id,emit)=>new ChallengeGame(stages[id-1],emit);
function simulate(g,ms){
  for(let t=0;t<ms;t+=35)g.tick(Math.min(ms-t,35));
}
function drain(g){
  for(let i=0;i<250&&g.busy&&!g.over;i++)g.tick(23.5);
  assert.ok(g.over||!g.busy,'resolution must end');
}
function moveTo(g,[col,rotation=0]){
  for(let i=0;i<rotation;i++)assert.ok(g.act('cw'));
  while(g.p.x+1!==col)assert.ok(g.act(g.p.x+1>col?'left':'right'));
}
function play(g,move){
  moveTo(g,move);
  assert.ok(g.act('drop'));
  drain(g);
}

test('three chapters of ten valid, different layouts with playable queues',()=>{
  assert.equal(stages.length,30);
  assert.equal(new Set(stages.map(s=>s.layout.join('/'))).size,30);
  assert.equal(new Set(stages.map(s=>s.name)).size,30);
  assert.deepEqual(stages.map(s=>s.id),Array.from({length:30},(_,i)=>i+1));
  assert.equal(stages.filter(s=>s.limit).length,5);
  for(const s of stages){
    assert.ok(validStage(s));
    assert.ok(s.tip.length>5&&s.solution.length&&s.solution.length<=s.queue.length);
  }
});
for(const s of stages)test(String(s.id).padStart(2,'0')+' '+s.name+' · three stars via normal inputs',()=>{
  let ended=0;
  const g=new ChallengeGame(s,name=>{if(name==='end')ended++});
  const maxTime=s.limit?Math.min(3000,s.limit*1000/s.solution.length-1000):2500;
  for(const [idx,move] of s.solution.entries()){
    assert.equal(g.turn,idx);assert.ok(!g.over);
    assert.equal(g.power||g.p.id,s.queue[idx]);
    assert.equal(g.nextPower||g.next,s.queue[idx+1]);
    assert.deepEqual(g.bag,[]);
    simulate(g,maxTime);
    assert.equal(g.p.y,0);
    assert.ok(!g.act('star')&&!g.cast('laser'));
    play(g,move);
    assert.equal(g.ms,(idx+1)*maxTime);
    assert.deepEqual(g.moves.length,idx+1);
  }
  assert.equal(ended,1);
  assert.equal(g.stars,3);
  assert.equal(g.outcome,'won');
  assert.ok(!g.act('drop')&&!g.undo());
  assert.equal(g.snapshot(),null);
});
test('no automatic drop or lock, even after manual soft drop onto the stack',()=>{
  const g=gameFor(1);
  assert.ok(g.act('left'));
  while(g.act('soft')){}
  const before=g.pose();
  g.tick(90000);
  assert.deepEqual(g.pose(),before);
  assert.equal(g.turn,0);
  g.act('drop');
  assert.equal(g.turn,1);
});
test('sixth level has exactly one winning straight drop and it starts two waves',()=>{
  const winners=[];
  for(let x=1;x<=8;x++){
    const g=gameFor(6);play(g,[x]);
    if(g.stars)winners.push([x,g.bestChain]);
  }
  assert.deepEqual(winners,[[8,2]]);
});
test('undo restores the board and queue, costs no time refund, and persists assistance',()=>{
  let g=gameFor(8);
  const start=structuredClone(g.board);
  assert.ok(!g.undo());
  g.tick(1000);play(g,[3]);
  const saved=g.snapshot();
  g=new ChallengeGame(g.stage,undefined,saved);
  assert.ok(g.undo());
  assert.deepEqual(g.board,start);
  assert.equal(g.turn,0);assert.equal(g.ms,1000);
  assert.equal(g.assisted,true);
  g=new ChallengeGame(g.stage,undefined,g.snapshot());
  for(const m of g.stage.solution)play(g,m);
  assert.equal(g.stars,2);
  assert.equal(gameFor(8).assisted,false);
});
test('a deviation offers a rewind to the last matching position for the hint',()=>{
  const g=gameFor(3);
  play(g,[1]);
  play(g,[1]);
  assert.equal(g.suggestion().from,1);
  assert.equal(g.turn,2);
  assert.equal(g.assisted,false);
  assert.ok(g.useHint());
  assert.equal(g.turn,1);
  assert.equal(g.guide.column,5);
  assert.equal(g.assisted,true);
  assert.equal(g.board.at(-1)[0],2);
  assert.deepEqual(new ChallengeGame(g.stage,undefined,g.snapshot()).guide,g.guide);
  play(g,[5]);play(g,[8]);
  assert.equal(g.stars,2);
});
test('every move in every solution can be taught from the actual current position',()=>{
  for(const s of stages){
    const g=new ChallengeGame(s);
    for(const [n,m] of s.solution.entries()){
      assert.ok(g.useHint());
      assert.equal(g.guide.from,n);
      assert.equal(g.guide.column,m[0]);assert.equal(g.guide.rotation,m[1]||0);
      moveTo(g,m);
      const y=g.landing();
      assert.deepEqual(g.guide.cells,g.p.cells.map(([a,b])=>[a+g.p.x,b+y]));
      assert.ok(g.act('drop'));drain(g);
    }
    assert.equal(g.stars,2);
  }
});
test('first-star victories, retries after a last move, and grading by time',()=>{
  const g=gameFor(1);
  play(g,[1]);play(g,[6]);
  assert.equal(g.stars,1);
  const late=gameFor(3);
  late.tick(30001);
  for(const m of late.stage.solution)play(late,m);
  assert.equal(late.stars,1);
  const failed=gameFor(6);
  play(failed,[3]);
  assert.ok(failed.canUndo&&failed.undo());play(failed,[8]);
  assert.equal(failed.stars,2);
});
test('a timed stage expires in play, never while resolving the last drop',()=>{
  const g=gameFor(8);g.tick(44999);
  assert.equal(g.secondsLeft,1);g.tick(1);
  assert.equal(g.outcome,'timeout');assert.ok(!g.canUndo);
  const h=gameFor(28);
  h.tick(49999);
  for(const m of h.stage.solution)play(h,m);
  assert.equal(h.result.stars,3);
  assert.equal(h.ms,49999);
});
test('restoring each move and frame preserves local gravity, hints, queue, score and elapsed time',()=>{
  let frames=0;
  for(const s of stages){
    let a=new ChallengeGame(s),b=new ChallengeGame(s);
    for(const m of s.solution){
      for(const g of [a,b]){g.tick(845.35);moveTo(g,m)}
      b=new ChallengeGame(s,undefined,b.snapshot());
      a.act('drop');b.act('drop');
      while(a.busy&&!a.over){
        const restored=new ChallengeGame(s,undefined,b.snapshot());
        assert.deepEqual(restored.board,a.board);assert.equal(restored.phase,a.phase);
        assert.equal(restored.delay,a.delay);
        assert.deepEqual(restored.clearing,a.clearing);
        a.tick(63.5);restored.tick(63.5);b=restored;
        assert.ok(++frames<5000);
      }
    }
    assert.deepEqual(b.result,a.result);assert.deepEqual(a.board,b.board);
    assert.equal(b.lines,a.lines);
  }
  assert.ok(frames>300);
});
test('invalid definitions and damaged progress are rejected before play',()=>{
  const s=stages[0];
  for(const bad of [{layout:['.........']},{layout:['88888888']},{layout:['....?1..']},{queue:[9]},
     {queue:['foo']},{queue:[]},{limit:-1},{goal:['gems',9]},{goal:['steps',1]},{size:4}]){
    assert.throws(()=>new ChallengeGame({...s,...bad}));
  }
  const save=JSON.parse(gameFor(1).snapshot());
  for(const change of [{id:2},{moves:[[8,0,0]]},{moves:[[5,0,0],[1,0,0]]},{ms:-2},{pose:[2,1,13]},
     {pose:null,ticks:1501},{moves:'abc'},{assisted:1}]){
    assert.throws(()=>new ChallengeGame(s,undefined,JSON.stringify({...save,...change})));
  }
});
test('chapter access uses best stars in the previous chapter only',()=>{
  const r={};
  assert.ok(openChapter(r,0));assert.ok(!openChapter(r,1)&&!openChapter(r,2));
  for(let i=1;i<=4;i++)r[i]={best:{stars:3}};
  assert.equal(chapterStars(r,0),chapterCosts[1]);
  assert.ok(openChapter(r,1));assert.ok(!openChapter(r,2));
  for(let i=11;i<=15;i++)r[i]={best:{stars:3}};
  assert.equal(chapterStars(r,1),chapterCosts[2]);
  assert.ok(openChapter(r,2));assert.ok(!openChapter(r,3));
  const best={stars:3,steps:3,ms:9000};
  assert.ok(isBetter({...best,steps:2,ms:13000},best));
  assert.ok(isBetter({...best,ms:8000},best));
  assert.ok(!isBetter({...best,stars:2,steps:1,ms:1000},best));
});
